/*
 * Minimal GLib implementation for libcroco WASM
 * Copyright (c) 2025 Superstruct Ltd, New Zealand
 * Licensed under LGPL-2.1
 */

#ifdef MINIMAL_GLIB_IMPL

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdarg.h>
#include <assert.h>

// Minimal GLib types
typedef char gchar;
typedef unsigned char guchar;
typedef int gint;
typedef unsigned int guint;
typedef long glong;
typedef unsigned long gulong;
typedef short gshort;
typedef unsigned short gushort;
typedef float gfloat;
typedef double gdouble;
typedef size_t gsize;
typedef ssize_t gssize;
typedef int gboolean;
typedef void* gpointer;
typedef const void* gconstpointer;

#define TRUE 1
#define FALSE 0
#define G_LIKELY(expr) (__builtin_expect (!!(expr), 1))
#define G_UNLIKELY(expr) (__builtin_expect (!!(expr), 0))

// Memory management
#define g_malloc malloc
#define g_malloc0(size) calloc(1, size)
#define g_realloc realloc
#define g_free free
#define g_new(type, count) ((type*)malloc(sizeof(type) * (count)))
#define g_new0(type, count) ((type*)calloc(count, sizeof(type)))

// String functions
#define g_strdup strdup
#define g_strcmp0(s1, s2) ((s1) == (s2) ? 0 : (!(s1) ? -1 : (!(s2) ? 1 : strcmp((s1), (s2)))))

char* g_strdup_printf(const char* format, ...) {
    va_list args;
    va_start(args, format);

    // Calculate required size
    va_list args_copy;
    va_copy(args_copy, args);
    int size = vsnprintf(NULL, 0, format, args_copy);
    va_end(args_copy);

    if (size < 0) {
        va_end(args);
        return NULL;
    }

    char* result = malloc(size + 1);
    if (result) {
        vsnprintf(result, size + 1, format, args);
    }

    va_end(args);
    return result;
}

// Logging (simplified)
typedef enum {
    G_LOG_LEVEL_ERROR    = 1 << 2,
    G_LOG_LEVEL_CRITICAL = 1 << 3,
    G_LOG_LEVEL_WARNING  = 1 << 4,
    G_LOG_LEVEL_MESSAGE  = 1 << 5,
    G_LOG_LEVEL_INFO     = 1 << 6,
    G_LOG_LEVEL_DEBUG    = 1 << 7
} GLogLevelFlags;

void g_log(const gchar* log_domain, GLogLevelFlags log_level, const gchar* format, ...) {
    const char* level_str = "LOG";
    switch (log_level) {
        case G_LOG_LEVEL_ERROR: level_str = "ERROR"; break;
        case G_LOG_LEVEL_CRITICAL: level_str = "CRITICAL"; break;
        case G_LOG_LEVEL_WARNING: level_str = "WARNING"; break;
        case G_LOG_LEVEL_MESSAGE: level_str = "MESSAGE"; break;
        case G_LOG_LEVEL_INFO: level_str = "INFO"; break;
        case G_LOG_LEVEL_DEBUG: level_str = "DEBUG"; break;
    }

    printf("[%s:%s] ", log_domain ? log_domain : "libcroco", level_str);

    va_list args;
    va_start(args, format);
    vprintf(format, args);
    va_end(args);

    printf("\n");
}

#define g_error(...) g_log(G_LOG_DOMAIN, G_LOG_LEVEL_ERROR, __VA_ARGS__)
#define g_critical(...) g_log(G_LOG_DOMAIN, G_LOG_LEVEL_CRITICAL, __VA_ARGS__)
#define g_warning(...) g_log(G_LOG_DOMAIN, G_LOG_LEVEL_WARNING, __VA_ARGS__)
#define g_message(...) g_log(G_LOG_DOMAIN, G_LOG_LEVEL_MESSAGE, __VA_ARGS__)
#define g_info(...) g_log(G_LOG_DOMAIN, G_LOG_LEVEL_INFO, __VA_ARGS__)
#define g_debug(...) g_log(G_LOG_DOMAIN, G_LOG_LEVEL_DEBUG, __VA_ARGS__)

// Return macros
#define g_return_if_fail(expr) do { if G_LIKELY(expr) { } else { g_warning("assertion failed: %s", #expr); return; } } while(0)
#define g_return_val_if_fail(expr, val) do { if G_LIKELY(expr) { } else { g_warning("assertion failed: %s", #expr); return (val); } } while(0)

// Assertions
#define g_assert(expr) assert(expr)
#define g_assert_not_reached() assert(0)

// Lists (minimal implementation)
typedef struct _GList GList;
struct _GList {
    gpointer data;
    GList* next;
    GList* prev;
};

GList* g_list_append(GList* list, gpointer data) {
    GList* new_node = g_new(GList, 1);
    new_node->data = data;
    new_node->next = NULL;
    new_node->prev = NULL;

    if (!list) {
        return new_node;
    }

    GList* last = list;
    while (last->next) {
        last = last->next;
    }

    last->next = new_node;
    new_node->prev = last;

    return list;
}

void g_list_free(GList* list) {
    while (list) {
        GList* next = list->next;
        g_free(list);
        list = next;
    }
}

guint g_list_length(GList* list) {
    guint length = 0;
    while (list) {
        length++;
        list = list->next;
    }
    return length;
}

#endif // MINIMAL_GLIB_IMPL