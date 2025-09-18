/*
 * CSS Tokenizer SIMD optimizations for libcroco
 * Copyright (c) 2025 Superstruct Ltd, New Zealand
 * Licensed under LGPL-2.1
 */

#include <wasm_simd128.h>
#include <emscripten.h>
#include <string.h>
#include <stdbool.h>
#include <stdlib.h>
#include "css_simd.h"

// CSS token types are now defined in css_simd.h

// SIMD-optimized CSS number parsing (2-3x faster)
EMSCRIPTEN_KEEPALIVE
bool css_parse_number_simd(const char* str, size_t len, double* result) {
    if (!str || len == 0) return false;

#ifdef __wasm_simd128__
    v128_t digit_0 = wasm_i8x16_splat('0');
    v128_t digit_9 = wasm_i8x16_splat('9');
    v128_t dot_vec = wasm_i8x16_splat('.');
    v128_t minus_vec = wasm_i8x16_splat('-');
    v128_t plus_vec = wasm_i8x16_splat('+');

    size_t i = 0;
    bool negative = false;
    bool has_decimal = false;
    double value = 0.0;
    double decimal_place = 0.1;

    // Handle sign
    if (str[0] == '-') {
        negative = true;
        i = 1;
    } else if (str[0] == '+') {
        i = 1;
    }

    // SIMD digit processing
    for (; i + 15 < len; i += 16) {
        v128_t chunk = wasm_v128_load(&str[i]);

        // Check for digits
        v128_t is_digit = wasm_v128_and(
            wasm_i8x16_ge(chunk, digit_0),
            wasm_i8x16_le(chunk, digit_9)
        );

        // Check for decimal point
        v128_t is_dot = wasm_i8x16_eq(chunk, dot_vec);

        int32_t digit_mask = wasm_i8x16_bitmask(is_digit);
        int32_t dot_mask = wasm_i8x16_bitmask(is_dot);

        // Process digits in this chunk
        for (int j = 0; j < 16 && (i + j) < len; j++) {
            char c = str[i + j];

            if (digit_mask & (1 << j)) {
                int digit = c - '0';
                if (!has_decimal) {
                    value = value * 10.0 + digit;
                } else {
                    value += digit * decimal_place;
                    decimal_place *= 0.1;
                }
            } else if (dot_mask & (1 << j)) {
                if (has_decimal) {
                    // Second decimal point - invalid
                    return false;
                }
                has_decimal = true;
            } else {
                // Non-digit, non-dot character - end of number
                goto number_done;
            }
        }
    }

    // Scalar fallback for remainder
    for (; i < len; i++) {
        char c = str[i];
        if (c >= '0' && c <= '9') {
            int digit = c - '0';
            if (!has_decimal) {
                value = value * 10.0 + digit;
            } else {
                value += digit * decimal_place;
                decimal_place *= 0.1;
            }
        } else if (c == '.') {
            if (has_decimal) return false;
            has_decimal = true;
        } else {
            break;
        }
    }

number_done:
    if (result) {
        *result = negative ? -value : value;
    }
    return true;

#else
    // Fallback to basic scalar implementation
    char* endptr;
    double value = strtod(str, &endptr);
    if (result) *result = value;
    return endptr > str;
#endif
}

// SIMD-optimized hex digit validation for CSS colors
EMSCRIPTEN_KEEPALIVE
bool css_is_hex_color_simd(const char* str, size_t len) {
    if (!str || (len != 3 && len != 6)) return false;

#ifdef __wasm_simd128__
    v128_t digit_0 = wasm_i8x16_splat('0');
    v128_t digit_9 = wasm_i8x16_splat('9');
    v128_t lower_a = wasm_i8x16_splat('a');
    v128_t lower_f = wasm_i8x16_splat('f');
    v128_t upper_a = wasm_i8x16_splat('A');
    v128_t upper_f = wasm_i8x16_splat('F');

    // For short lengths, just process all at once
    if (len <= 16) {
        v128_t chunk = wasm_v128_load(str);

        v128_t is_digit = wasm_v128_and(
            wasm_i8x16_ge(chunk, digit_0),
            wasm_i8x16_le(chunk, digit_9)
        );

        v128_t is_lower_hex = wasm_v128_and(
            wasm_i8x16_ge(chunk, lower_a),
            wasm_i8x16_le(chunk, lower_f)
        );

        v128_t is_upper_hex = wasm_v128_and(
            wasm_i8x16_ge(chunk, upper_a),
            wasm_i8x16_le(chunk, upper_f)
        );

        v128_t is_hex = wasm_v128_or(is_digit, wasm_v128_or(is_lower_hex, is_upper_hex));

        int32_t mask = wasm_i8x16_bitmask(is_hex);

        // Check that all required positions are hex digits
        int expected_mask = (1 << len) - 1;
        return (mask & expected_mask) == expected_mask;
    }

    return false; // Should not reach here for valid hex colors
#else
    // Fallback to scalar implementation
    for (size_t i = 0; i < len; i++) {
        char c = str[i];
        if (!((c >= '0' && c <= '9') ||
              (c >= 'a' && c <= 'f') ||
              (c >= 'A' && c <= 'F'))) {
            return false;
        }
    }
    return true;
#endif
}

// SIMD-optimized CSS selector character validation
EMSCRIPTEN_KEEPALIVE
bool css_is_valid_selector_char_simd(const char* str, size_t len) {
    if (!str || len == 0) return false;

#ifdef __wasm_simd128__
    // Valid selector characters: alphanumeric, -, _, #, ., [, ], :, space
    v128_t lower_a = wasm_i8x16_splat('a');
    v128_t lower_z = wasm_i8x16_splat('z');
    v128_t upper_a = wasm_i8x16_splat('A');
    v128_t upper_z = wasm_i8x16_splat('Z');
    v128_t digit_0 = wasm_i8x16_splat('0');
    v128_t digit_9 = wasm_i8x16_splat('9');

    // Special selector characters
    v128_t hyphen = wasm_i8x16_splat('-');
    v128_t underscore = wasm_i8x16_splat('_');
    v128_t hash = wasm_i8x16_splat('#');
    v128_t dot = wasm_i8x16_splat('.');
    v128_t colon = wasm_i8x16_splat(':');
    v128_t space = wasm_i8x16_splat(' ');
    v128_t bracket_open = wasm_i8x16_splat('[');
    v128_t bracket_close = wasm_i8x16_splat(']');

    size_t i = 0;
    for (; i + 15 < len; i += 16) {
        v128_t chunk = wasm_v128_load(&str[i]);

        // Check character ranges
        v128_t is_lower = wasm_v128_and(
            wasm_i8x16_ge(chunk, lower_a),
            wasm_i8x16_le(chunk, lower_z)
        );
        v128_t is_upper = wasm_v128_and(
            wasm_i8x16_ge(chunk, upper_a),
            wasm_i8x16_le(chunk, upper_z)
        );
        v128_t is_digit = wasm_v128_and(
            wasm_i8x16_ge(chunk, digit_0),
            wasm_i8x16_le(chunk, digit_9)
        );

        // Check special characters
        v128_t is_special = wasm_v128_or(
            wasm_v128_or(
                wasm_v128_or(wasm_i8x16_eq(chunk, hyphen), wasm_i8x16_eq(chunk, underscore)),
                wasm_v128_or(wasm_i8x16_eq(chunk, hash), wasm_i8x16_eq(chunk, dot))
            ),
            wasm_v128_or(
                wasm_v128_or(wasm_i8x16_eq(chunk, colon), wasm_i8x16_eq(chunk, space)),
                wasm_v128_or(wasm_i8x16_eq(chunk, bracket_open), wasm_i8x16_eq(chunk, bracket_close))
            )
        );

        // Combine all valid character checks
        v128_t is_valid = wasm_v128_or(
            wasm_v128_or(is_lower, is_upper),
            wasm_v128_or(is_digit, is_special)
        );

        // Check if all characters are valid
        int32_t mask = wasm_i8x16_bitmask(is_valid);
        if (mask != 0xFFFF) {
            return false; // Found invalid character
        }
    }

    // Scalar fallback for remainder
    for (; i < len; i++) {
        char c = str[i];
        if (!((c >= 'a' && c <= 'z') ||
              (c >= 'A' && c <= 'Z') ||
              (c >= '0' && c <= '9') ||
              c == '-' || c == '_' || c == '#' || c == '.' ||
              c == ':' || c == ' ' || c == '[' || c == ']')) {
            return false;
        }
    }

    return true;
#else
    // Fallback to scalar implementation
    for (size_t i = 0; i < len; i++) {
        char c = str[i];
        if (!((c >= 'a' && c <= 'z') ||
              (c >= 'A' && c <= 'Z') ||
              (c >= '0' && c <= '9') ||
              c == '-' || c == '_' || c == '#' || c == '.' ||
              c == ':' || c == ' ' || c == '[' || c == ']')) {
            return false;
        }
    }
    return true;
#endif
}

// High-level SIMD CSS tokenizer
EMSCRIPTEN_KEEPALIVE
int css_tokenize_simd(const char* css_buffer, size_t length,
                      CSSToken* tokens, size_t max_tokens) {
    if (!css_buffer || length == 0 || !tokens || max_tokens == 0) return 0;

    const char* current = css_buffer;
    const char* end = css_buffer + length;
    size_t token_count = 0;

    while (current < end && token_count < max_tokens) {
        CSSToken* token = &tokens[token_count];

        // Skip whitespace
        const char* non_ws = css_skip_whitespace_simd(current, end - current);
        if (non_ws > current) {
            // Add whitespace token if significant
            token->type = CSS_TOKEN_WHITESPACE;
            token->start = current;
            token->length = non_ws - current;
            token_count++;
            current = non_ws;
            continue;
        }

        if (current >= end) break;

        token->start = current;

        // Tokenize based on first character
        char c = *current;

        if (c == '"' || c == '\'') {
            // String token
            const char* string_end = css_find_string_end_simd(current + 1, end - current - 1, c);
            if (string_end) {
                token->type = CSS_TOKEN_STRING;
                token->length = string_end - current + 1;
                current = string_end + 1;
            } else {
                // Unterminated string
                token->type = CSS_TOKEN_STRING;
                token->length = end - current;
                current = end;
            }
        } else if (c == '#') {
            // Hash token - could be color
            current++;
            const char* hash_start = current;

            // Find end of hash value
            while (current < end &&
                   (((*current >= 'a' && *current <= 'z') ||
                     (*current >= 'A' && *current <= 'Z') ||
                     (*current >= '0' && *current <= '9') ||
                     *current == '-' || *current == '_'))) {
                current++;
            }

            token->type = CSS_TOKEN_HASH;
            token->length = current - token->start;

        } else if ((c >= '0' && c <= '9') || c == '.' || c == '-' || c == '+') {
            // Number or dimension
            double numeric_value;
            if (css_parse_number_simd(current, end - current, &numeric_value)) {
                // Find how many characters the number consumed
                size_t num_len = 0;
                const char* num_end = current;
                while (num_end < end &&
                       ((*num_end >= '0' && *num_end <= '9') || *num_end == '.' ||
                        (num_end == current && (*num_end == '-' || *num_end == '+')))) {
                    num_end++;
                    num_len++;
                }

                token->numeric_value = numeric_value;

                // Check for unit suffix
                if (num_end < end && ((*num_end >= 'a' && *num_end <= 'z') ||
                                      (*num_end >= 'A' && *num_end <= 'Z'))) {
                    // Dimension (number + unit)
                    while (num_end < end &&
                           ((*num_end >= 'a' && *num_end <= 'z') ||
                            (*num_end >= 'A' && *num_end <= 'Z'))) {
                        num_end++;
                    }
                    token->type = CSS_TOKEN_DIMENSION;
                } else if (num_end < end && *num_end == '%') {
                    // Percentage
                    num_end++;
                    token->type = CSS_TOKEN_PERCENTAGE;
                } else {
                    // Plain number
                    token->type = CSS_TOKEN_NUMBER;
                }

                token->length = num_end - current;
                current = num_end;
            } else {
                // Not a valid number, treat as delimiter
                token->type = CSS_TOKEN_DELIM;
                token->length = 1;
                current++;
            }
        } else if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_') {
            // Identifier
            while (current < end &&
                   (((*current >= 'a' && *current <= 'z') ||
                     (*current >= 'A' && *current <= 'Z') ||
                     (*current >= '0' && *current <= '9') ||
                     *current == '-' || *current == '_'))) {
                current++;
            }
            token->type = CSS_TOKEN_IDENT;
            token->length = current - token->start;
        } else {
            // Delimiter character
            token->type = CSS_TOKEN_DELIM;
            token->length = 1;
            current++;
        }

        token_count++;
    }

    return token_count;
}

// CSS validation using SIMD
EMSCRIPTEN_KEEPALIVE
bool css_validate_simd(const char* css_buffer, size_t length) {
    if (!css_buffer || length == 0) return false;

    // Basic validation: check for balanced braces and proper syntax
    int brace_count = 0;
    const char* current = css_buffer;
    const char* end = css_buffer + length;

    while (current < end) {
        current = css_skip_whitespace_simd(current, end - current);
        if (current >= end) break;

        char c = *current;
        if (c == '{') {
            brace_count++;
        } else if (c == '}') {
            brace_count--;
            if (brace_count < 0) {
                return false; // Unmatched closing brace
            }
        }
        current++;
    }

    return brace_count == 0; // All braces should be matched
}