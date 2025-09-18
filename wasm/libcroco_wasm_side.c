/*
 * LibCroco WASM SIDE_MODULE wrapper
 * Copyright (c) 2002-2003 Dodji Seketeli <dodji@seketeli.org>
 * Copyright (c) 2025 Superstruct Ltd, New Zealand
 * Licensed under LGPL-2.1
 */

#ifdef USE_DLOPEN_DEPS

#include <emscripten.h>
#include <dlfcn.h>
#include <stdio.h>

// Dynamic loading handles
static void* glib_handle = NULL;
static void* libxml2_handle = NULL;

// GLib function pointers (loaded dynamically)
static void* (*g_malloc_ptr)(size_t size) = NULL;
static void (*g_free_ptr)(void* ptr) = NULL;
static char* (*g_strdup_ptr)(const char* str) = NULL;
static void (*g_log_ptr)(const char* log_domain, int log_level, const char* format, ...) = NULL;

// LibXML2 function pointers (if available)
#ifdef HAVE_LIBXML
static void* (*xmlMalloc_ptr)(size_t size) = NULL;
static void (*xmlFree_ptr)(void* ptr) = NULL;
#endif

// Initialize dependencies via dlopen()
EMSCRIPTEN_KEEPALIVE
int libcroco_init_deps() {
    // Load glib.wasm
    glib_handle = dlopen("glib-side.wasm", RTLD_NOW);
    if (!glib_handle) {
        printf("Failed to load glib-side.wasm: %s\n", dlerror());
        return 0;
    }

    // Load GLib function pointers
    g_malloc_ptr = dlsym(glib_handle, "g_malloc");
    g_free_ptr = dlsym(glib_handle, "g_free");
    g_strdup_ptr = dlsym(glib_handle, "g_strdup");
    g_log_ptr = dlsym(glib_handle, "g_log");

    if (!g_malloc_ptr || !g_free_ptr || !g_strdup_ptr || !g_log_ptr) {
        printf("Failed to load required GLib functions\n");
        return 0;
    }

#ifdef HAVE_LIBXML
    // Load libxml2.wasm (optional)
    libxml2_handle = dlopen("libxml2-side.wasm", RTLD_NOW);
    if (libxml2_handle) {
        xmlMalloc_ptr = dlsym(libxml2_handle, "xmlMalloc");
        xmlFree_ptr = dlsym(libxml2_handle, "xmlFree");

        if (!xmlMalloc_ptr || !xmlFree_ptr) {
            printf("Warning: Failed to load some LibXML2 functions\n");
        }
    } else {
        printf("Warning: LibXML2 not available: %s\n", dlerror());
    }
#endif

    return 1;
}

// Cleanup dependencies
EMSCRIPTEN_KEEPALIVE
void libcroco_cleanup_deps() {
    if (glib_handle) {
        dlclose(glib_handle);
        glib_handle = NULL;
    }

#ifdef HAVE_LIBXML
    if (libxml2_handle) {
        dlclose(libxml2_handle);
        libxml2_handle = NULL;
    }
#endif
}

// GLib function redirects (these replace the actual GLib calls in libcroco)
void* g_malloc(size_t size) {
    if (g_malloc_ptr) return g_malloc_ptr(size);
    return NULL;
}

void g_free(void* ptr) {
    if (g_free_ptr) g_free_ptr(ptr);
}

char* g_strdup(const char* str) {
    if (g_strdup_ptr) return g_strdup_ptr(str);
    return NULL;
}

void g_log(const char* log_domain, int log_level, const char* format, ...) {
    if (g_log_ptr) {
        va_list args;
        va_start(args, format);
        g_log_ptr(log_domain, log_level, format, args);
        va_end(args);
    }
}

#ifdef HAVE_LIBXML
// LibXML2 function redirects
void* xmlMalloc(size_t size) {
    if (xmlMalloc_ptr) return xmlMalloc_ptr(size);
    return NULL;
}

void xmlFree(void* ptr) {
    if (xmlFree_ptr) xmlFree_ptr(ptr);
}
#endif

// Additional utility macros for common GLib patterns
#define g_return_if_fail(expr) do { if (!(expr)) return; } while(0)
#define g_return_val_if_fail(expr, val) do { if (!(expr)) return (val); } while(0)
#define g_new(type, count) ((type*)g_malloc(sizeof(type) * (count)))
#define g_new0(type, count) ((type*)g_malloc0(sizeof(type) * (count)))

void* g_malloc0(size_t size) {
    void* ptr = g_malloc(size);
    if (ptr) {
        memset(ptr, 0, size);
    }
    return ptr;
}

// Common logging macros
#define G_LOG_LEVEL_ERROR    (1 << 2)
#define G_LOG_LEVEL_CRITICAL (1 << 3)
#define G_LOG_LEVEL_WARNING  (1 << 4)
#define G_LOG_LEVEL_MESSAGE  (1 << 5)
#define G_LOG_LEVEL_INFO     (1 << 6)
#define G_LOG_LEVEL_DEBUG    (1 << 7)

#define g_error(...) g_log(G_LOG_DOMAIN, G_LOG_LEVEL_ERROR, __VA_ARGS__)
#define g_critical(...) g_log(G_LOG_DOMAIN, G_LOG_LEVEL_CRITICAL, __VA_ARGS__)
#define g_warning(...) g_log(G_LOG_DOMAIN, G_LOG_LEVEL_WARNING, __VA_ARGS__)
#define g_message(...) g_log(G_LOG_DOMAIN, G_LOG_LEVEL_MESSAGE, __VA_ARGS__)

#endif // USE_DLOPEN_DEPS