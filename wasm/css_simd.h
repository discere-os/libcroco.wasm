/*
 * CSS SIMD function declarations
 * Copyright (c) 2025 Superstruct Ltd, New Zealand
 * Licensed under LGPL-2.1
 */

#ifndef CSS_SIMD_H
#define CSS_SIMD_H

#include <stdbool.h>
#include <stddef.h>

// CSS parser SIMD functions
bool css_simd_available(void);
const char* css_skip_whitespace_simd(const char* str, size_t len);
bool css_is_valid_identifier_simd(const char* str, size_t len);
const char* css_find_string_end_simd(const char* str, size_t len, char quote_char);
const char* css_skip_comment_simd(const char* str, size_t len);
int css_parse_simd(const char* css_buffer, size_t length, void** result_ptr, size_t* result_size);

// CSS tokenizer SIMD functions
bool css_parse_number_simd(const char* str, size_t len, double* result);
bool css_is_hex_color_simd(const char* str, size_t len);
bool css_is_valid_selector_char_simd(const char* str, size_t len);
bool css_validate_simd(const char* css_buffer, size_t length);

// CSS token structure (simplified)
typedef enum {
    CSS_TOKEN_UNKNOWN = 0,
    CSS_TOKEN_IDENT,
    CSS_TOKEN_STRING,
    CSS_TOKEN_NUMBER,
    CSS_TOKEN_DIMENSION,
    CSS_TOKEN_PERCENTAGE,
    CSS_TOKEN_HASH,
    CSS_TOKEN_DELIM,
    CSS_TOKEN_WHITESPACE,
    CSS_TOKEN_COMMENT
} CSSTokenType;

typedef struct {
    CSSTokenType type;
    const char* start;
    size_t length;
    double numeric_value;
} CSSToken;

int css_tokenize_simd(const char* css_buffer, size_t length, CSSToken* tokens, size_t max_tokens);

#endif // CSS_SIMD_H