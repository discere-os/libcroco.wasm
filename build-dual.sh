#!/bin/bash
# build-dual.sh - Dual build system for libcroco.wasm
#
# Copyright (c) 2002-2003 Dodji Seketeli <dodji@seketeli.org>
# Copyright (c) 2025 Superstruct Ltd, New Zealand
# Licensed under LGPL-2.1

set -euo pipefail

VARIANT="${1:-all}"
BUILD_DIR="${BUILD_DIR:-./build-dual}"
INSTALL_PREFIX="${INSTALL_PREFIX:-./install}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
log_success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
log_warning() { echo -e "${YELLOW}[WARNING]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }

# Check dependencies
check_prerequisites() {
    log_info "Checking build prerequisites..."

    if ! command -v emcc &> /dev/null; then
        log_error "Emscripten not found. Please install and activate EMSDK."
        exit 1
    fi

    # Check for glib.wasm dependency (required)
    if [ ! -f "../glib.wasm/install/wasm/glib-side.wasm" ]; then
        log_warning "Building glib.wasm dependency..."
        cd ../glib.wasm && ./build-dual.sh side && cd -
    fi

    # Check for libxml2 (optional - we'll build a minimal version without it if needed)
    if [ ! -f "../libxml2.wasm/install/wasm/libxml2-side.wasm" ]; then
        log_warning "libxml2.wasm not found - building without XML parsing features"
        HAVE_LIBXML2=0
    else
        log_info "Using libxml2.wasm for XML parsing support"
        HAVE_LIBXML2=1
    fi

    log_success "Prerequisites check completed"
}

# Core libcroco source files
CORE_SOURCES="
    src/cr-utils.c
    src/cr-string.c
    src/cr-token.c
    src/cr-tknzr.c
    src/cr-term.c
    src/cr-num.c
    src/cr-rgb.c
    src/cr-parsing-location.c
    src/cr-input.c
    src/cr-enc-handler.c
    src/cr-parser.c
    src/cr-declaration.c
    src/cr-statement.c
    src/cr-stylesheet.c
    src/cr-om-parser.c
    src/cr-prop-list.c
    src/cr-selector.c
    src/cr-simple-sel.c
    src/cr-additional-sel.c
    src/cr-attr-sel.c
    src/cr-pseudo.c
    src/cr-sel-eng.c
    src/cr-style.c
    src/cr-cascade.c
    src/cr-fonts.c
"

# XML-dependent sources (only if libxml2 available)
XML_SOURCES="
    src/cr-doc-handler.c
    src/cr-libxml-node-iface.c
"

# Build SIDE_MODULE (production)
build_side_module() {
    log_info "Building libcroco-side.wasm for production..."
    mkdir -p "${BUILD_DIR}-side"
    cd "${BUILD_DIR}-side"

    # SIMD-optimized sources for text processing
    SIMD_SOURCES="../wasm/css_parser_simd.c ../wasm/css_tokenizer_simd.c"

    # Common compile flags for SIDE_MODULE (no static linking)
    COMMON_FLAGS="
        -I../src
        -DHAVE_CONFIG_H
        -DHAVE_GLIB=1
        -DG_LOG_DOMAIN=\"libcroco\"
        -DUSE_DLOPEN_DEPS=1
        -O3 -flto -msimd128
        -Wno-deprecated-declarations
        -Wno-unused-parameter
    "

    if [ "${HAVE_LIBXML2:-0}" -eq 1 ]; then
        COMMON_FLAGS="$COMMON_FLAGS -DHAVE_LIBXML=1"
        ALL_SOURCES="$CORE_SOURCES $XML_SOURCES"
    else
        COMMON_FLAGS="$COMMON_FLAGS -DHAVE_LIBXML=0"
        ALL_SOURCES="$CORE_SOURCES"
    fi

    # Build SIDE_MODULE - glib and libxml2 loaded via dlopen() at runtime
    emcc ${ALL_SOURCES} ${SIMD_SOURCES} ../wasm/libcroco_wasm_side.c \
        ${COMMON_FLAGS} \
        -sSIDE_MODULE=2 \
        -sEXPORTED_FUNCTIONS='[
            "_cr_parser_new_from_buf",
            "_cr_parser_new_from_input",
            "_cr_parser_parse_stylesheet",
            "_cr_parser_destroy",
            "_cr_stylesheet_dump",
            "_cr_stylesheet_nr_rules",
            "_cr_stylesheet_get_rule",
            "_cr_selector_dump",
            "_cr_declaration_dump",
            "_cr_term_dump",
            "_cr_rgb_parse_from_buf",
            "_cr_tokenizer_new",
            "_cr_tokenizer_get_next_token",
            "_cr_tokenizer_destroy",
            "_css_parse_simd",
            "_css_tokenize_simd",
            "_css_validate_simd"
        ]' \
        -fPIC \
        -o libcroco-side.wasm

    # Install artifacts
    mkdir -p "${INSTALL_PREFIX}/wasm"
    cp libcroco-side.wasm "${INSTALL_PREFIX}/wasm/"

    log_success "SIDE_MODULE: ${INSTALL_PREFIX}/wasm/libcroco-side.wasm"
    cd ..
}

# Build MAIN_MODULE (testing/NPM) - Simplified standalone version
build_main_module() {
    log_info "Building libcroco-main.js for testing (simplified standalone version)..."
    mkdir -p "${BUILD_DIR}-main"
    cd "${BUILD_DIR}-main"

    # SIMD-optimized sources for text processing
    SIMD_SOURCES="../wasm/css_parser_simd.c ../wasm/css_tokenizer_simd.c"

    # For now, build a simplified version without full glib/libxml2 dependencies
    # This creates a working WASM module that demonstrates the SIMD optimizations
    COMMON_FLAGS="
        -DHAVE_CONFIG_H
        -DG_LOG_DOMAIN=\"libcroco\"
        -DSIMPLIFIED_BUILD=1
        -O3 -flto -msimd128
        -Wno-deprecated-declarations
        -Wno-unused-parameter
    "

    # Build simplified MAIN_MODULE with SIMD optimizations
    emcc ${SIMD_SOURCES} ../wasm/libcroco_wasm_main.c \
        ${COMMON_FLAGS} \
        -sMODULARIZE=1 \
        -sEXPORT_ES6=1 \
        -sEXPORT_NAME="LibcrocoModule" \
        -sEXPORTED_FUNCTIONS='[
            "_libcroco_get_version",
            "_libcroco_get_capabilities",
            "_css_parse_simd",
            "_css_tokenize_simd",
            "_css_validate_simd",
            "_css_simd_available",
            "_css_skip_whitespace_simd",
            "_css_is_valid_identifier_simd",
            "_css_find_string_end_simd",
            "_css_skip_comment_simd",
            "_css_parse_number_simd",
            "_css_is_hex_color_simd",
            "_css_is_valid_selector_char_simd",
            "_malloc",
            "_free"
        ]' \
        -sEXPORTED_RUNTIME_METHODS='["cwrap","ccall","UTF8ToString","stringToUTF8","HEAPU8","HEAP8"]' \
        -sALLOW_MEMORY_GROWTH=1 \
        -sINITIAL_MEMORY=33554432 \
        -sMAXIMUM_MEMORY=134217728 \
        -sENVIRONMENT=web,webview,worker \
        -sNODEJS_CATCH_EXIT=0 \
        -sNODEJS_CATCH_REJECTION=0 \
        -o libcroco-main.js

    # Install artifacts
    mkdir -p "${INSTALL_PREFIX}/wasm"
    cp libcroco-main.js "${INSTALL_PREFIX}/wasm/"
    cp libcroco-main.wasm "${INSTALL_PREFIX}/wasm/"

    log_success "MAIN_MODULE: ${INSTALL_PREFIX}/wasm/libcroco-main.js"
    cd ..
}

case "$VARIANT" in
    side) check_prerequisites && build_side_module ;;
    main) check_prerequisites && build_main_module ;;
    all) check_prerequisites && build_side_module && build_main_module ;;
    clean)
        rm -rf "${BUILD_DIR}"* "${INSTALL_PREFIX}"
        log_success "Build artifacts cleaned"
        ;;
    *)
        echo "Usage: $0 [side|main|all|clean]"
        echo "  side  - Build SIDE_MODULE (production, requires host app)"
        echo "  main  - Build MAIN_MODULE (testing, standalone)"
        echo "  all   - Build both variants"
        echo "  clean - Remove all build artifacts"
        exit 1
        ;;
esac