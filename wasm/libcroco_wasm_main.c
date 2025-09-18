/*
 * LibCroco WASM MAIN_MODULE wrapper
 * Copyright (c) 2002-2003 Dodji Seketeli <dodji@seketeli.org>
 * Copyright (c) 2025 Superstruct Ltd, New Zealand
 * Licensed under LGPL-2.1
 */

#include <emscripten.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "css_simd.h"

#ifdef SIMPLIFIED_BUILD
// For simplified build without full libcroco dependencies

// MAIN_MODULE uses built-in functions, no external dependencies needed
EMSCRIPTEN_KEEPALIVE
int libcroco_init_deps() {
    // For simplified MAIN_MODULE, no dependencies needed
    return 1;
}

EMSCRIPTEN_KEEPALIVE
void libcroco_cleanup_deps() {
    // No dynamic cleanup needed for simplified MAIN_MODULE
}

#else
// For full build with libcroco dependencies
#include "libcroco.h"

// MAIN_MODULE uses statically linked glib, so no dlopen needed
EMSCRIPTEN_KEEPALIVE
int libcroco_init_deps() {
    // For full MAIN_MODULE, dependencies are statically linked
    return 1;
}

EMSCRIPTEN_KEEPALIVE
void libcroco_cleanup_deps() {
    // No dynamic cleanup needed for MAIN_MODULE
}
#endif

// Additional utility functions for JavaScript integration

EMSCRIPTEN_KEEPALIVE
char* libcroco_get_version() {
#ifdef SIMPLIFIED_BUILD
    return "0.6.99-wasm-simplified";
#else
    return "0.6.99-wasm";
#endif
}

EMSCRIPTEN_KEEPALIVE
int libcroco_get_capabilities() {
    int caps = 1; // Base CSS parsing

#ifdef SIMPLIFIED_BUILD
    // Simplified build has limited capabilities
    caps = 1; // Basic CSS parsing
#else
    #ifdef HAVE_LIBXML
        caps |= 2; // XML parsing support
    #endif
#endif

    caps |= 4; // SIMD optimizations (always available)

    return caps;
}

// Memory management helpers for JavaScript
EMSCRIPTEN_KEEPALIVE
void* libcroco_malloc(size_t size) {
    return malloc(size);
}

EMSCRIPTEN_KEEPALIVE
void libcroco_free(void* ptr) {
    if (ptr) free(ptr);
}

EMSCRIPTEN_KEEPALIVE
char* libcroco_strdup(const char* str) {
    if (!str) return NULL;

    size_t len = strlen(str) + 1;
    char* copy = malloc(len);
    if (copy) {
        memcpy(copy, str, len);
    }
    return copy;
}

#ifdef SIMPLIFIED_BUILD
// For simplified build, we provide stub functions that work with SIMD implementations

EMSCRIPTEN_KEEPALIVE
void* libcroco_parse_css_buffer(const char* css_buffer, size_t length) {
    // In simplified build, this returns a dummy pointer
    // Real parsing is done by SIMD functions
    return (void*)1; // Non-null to indicate "success"
}

EMSCRIPTEN_KEEPALIVE
void libcroco_destroy_stylesheet(void* stylesheet) {
    // No cleanup needed for simplified build
}

EMSCRIPTEN_KEEPALIVE
int libcroco_stylesheet_get_rule_count(void* stylesheet) {
    // Simplified version - would need actual parsing implementation
    return 0;
}

#else
// Full libcroco implementation (when dependencies are available)

// Convenient buffer management for CSS parsing
EMSCRIPTEN_KEEPALIVE
CRInput* libcroco_create_input_from_buffer(const char* buffer, size_t length) {
    if (!buffer || length == 0) return NULL;

    // Create input from buffer - libcroco will manage the memory
    return cr_input_new_from_buf((guchar*)buffer, (gulong)length, CR_UTF_8, FALSE);
}

EMSCRIPTEN_KEEPALIVE
void libcroco_destroy_input(CRInput* input) {
    if (input) {
        cr_input_destroy(input);
    }
}

// CSS Stylesheet parsing convenience functions
EMSCRIPTEN_KEEPALIVE
CRStyleSheet* libcroco_parse_css_buffer(const char* css_buffer, size_t length) {
    if (!css_buffer || length == 0) return NULL;

    CRParser* parser = cr_parser_new(NULL);
    if (!parser) return NULL;

    CRInput* input = libcroco_create_input_from_buffer(css_buffer, length);
    if (!input) {
        cr_parser_destroy(parser);
        return NULL;
    }

    CRStyleSheet* stylesheet = NULL;
    enum CRStatus status = cr_parser_parse_stylesheet_from_input(parser, input, &stylesheet);

    cr_parser_destroy(parser);

    return (status == CR_OK) ? stylesheet : NULL;
}

EMSCRIPTEN_KEEPALIVE
void libcroco_destroy_stylesheet(CRStyleSheet* stylesheet) {
    if (stylesheet) {
        cr_stylesheet_destroy(stylesheet);
    }
}

// CSS Rule inspection
EMSCRIPTEN_KEEPALIVE
int libcroco_stylesheet_get_rule_count(CRStyleSheet* stylesheet) {
    if (!stylesheet) return 0;
    return cr_stylesheet_nr_rules(stylesheet);
}

EMSCRIPTEN_KEEPALIVE
CRStatement* libcroco_stylesheet_get_rule(CRStyleSheet* stylesheet, int index) {
    if (!stylesheet) return NULL;
    return cr_stylesheet_get_rule(stylesheet, index);
}

// CSS Rule type detection
EMSCRIPTEN_KEEPALIVE
int libcroco_statement_get_type(CRStatement* statement) {
    if (!statement) return -1;
    return statement->type;
}

// CSS Selector inspection
EMSCRIPTEN_KEEPALIVE
CRSelector* libcroco_ruleset_get_selector(CRStatement* ruleset) {
    if (!ruleset || ruleset->type != RULESET_STMT) return NULL;
    return ruleset->kind.ruleset->sel_list;
}

// CSS Declaration inspection
EMSCRIPTEN_KEEPALIVE
CRDeclaration* libcroco_ruleset_get_declarations(CRStatement* ruleset) {
    if (!ruleset || ruleset->type != RULESET_STMT) return NULL;
    return ruleset->kind.ruleset->decl_list;
}

// String output helpers (memory managed by JavaScript)
EMSCRIPTEN_KEEPALIVE
char* libcroco_selector_to_string(CRSelector* selector) {
    if (!selector) return NULL;

    GString* str = g_string_new(NULL);
    if (!str) return NULL;

    cr_selector_dump(selector, str);

    char* result = libcroco_strdup(str->str);
    g_string_free(str, TRUE);

    return result;
}

EMSCRIPTEN_KEEPALIVE
char* libcroco_declaration_to_string(CRDeclaration* declaration) {
    if (!declaration) return NULL;

    GString* str = g_string_new(NULL);
    if (!str) return NULL;

    cr_declaration_dump(declaration, str, 0, TRUE);

    char* result = libcroco_strdup(str->str);
    g_string_free(str, TRUE);

    return result;
}

#endif