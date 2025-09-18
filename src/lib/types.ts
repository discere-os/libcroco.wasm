/**
 * TypeScript definitions for libcroco.wasm
 * Copyright (c) 2002-2003 Dodji Seketeli <dodji@seketeli.org>
 * Copyright (c) 2025 Superstruct Ltd, New Zealand
 * Licensed under LGPL-2.1
 */

/**
 * CSS parsing options for libcroco
 */
export interface LibcrocoOptions {
  /** Enable SIMD optimizations for parsing (default: true) */
  simdOptimizations?: boolean
  /** Maximum memory in MB (default: 64) */
  maxMemoryMB?: number
  /** Enable XML parsing features if libxml2 available (default: true) */
  xmlSupport?: boolean
}

/**
 * CSS token types from libcroco
 */
export enum CSSTokenType {
  UNKNOWN = 0,
  IDENT = 1,
  STRING = 2,
  NUMBER = 3,
  DIMENSION = 4,
  PERCENTAGE = 5,
  HASH = 6,
  DELIM = 7,
  WHITESPACE = 8,
  COMMENT = 9
}

/**
 * CSS statement types
 */
export enum CSSStatementType {
  UNKNOWN_STMT = 0,
  RULESET_STMT = 1,
  AT_RULES_STMT = 2,
  AT_IMPORT_RULE_STMT = 3,
  AT_MEDIA_RULE_STMT = 4,
  AT_PAGE_RULE_STMT = 5,
  AT_CHARSET_RULE_STMT = 6,
  AT_FONT_FACE_RULE_STMT = 7
}

/**
 * CSS selector types
 */
export enum CSSSelectorType {
  NO_COMBINATOR = 0,
  DESCENDANT_COMBINATOR = 1,
  CHILD_COMBINATOR = 2,
  ADJ_SIBLING_COMBINATOR = 3
}

/**
 * Represents a parsed CSS token
 */
export interface CSSToken {
  /** Token type */
  type: CSSTokenType
  /** Token text content */
  value: string
  /** Numeric value for NUMBER, DIMENSION, PERCENTAGE tokens */
  numericValue?: number
  /** Position in source CSS */
  position?: number
}

/**
 * CSS parsing result
 */
export interface CSSParseResult {
  /** Parse success status */
  success: boolean
  /** Parsed stylesheet object */
  stylesheet?: CSSStylesheet
  /** Parse error message if failed */
  error?: string
  /** Number of rules parsed */
  ruleCount?: number
  /** Parsing performance metrics */
  metrics?: {
    /** Time taken in milliseconds */
    parseTime: number
    /** Whether SIMD was used */
    simdUsed: boolean
    /** Memory usage in bytes */
    memoryUsed: number
  }
}

/**
 * Represents a CSS stylesheet
 */
export interface CSSStylesheet {
  /** Get number of rules in stylesheet */
  getRuleCount(): number
  /** Get rule by index */
  getRule(index: number): CSSStatement | null
  /** Get all rules */
  getAllRules(): CSSStatement[]
  /** Convert stylesheet to CSS text */
  toString(): string
  /** Destroy and cleanup resources */
  destroy(): void
}

/**
 * Represents a CSS statement (rule)
 */
export interface CSSStatement {
  /** Statement type */
  type: CSSStatementType
  /** Get statement as CSS text */
  toString(): string
}

/**
 * CSS ruleset (selector + declarations)
 */
export interface CSSRuleset extends CSSStatement {
  /** Get selector list */
  getSelectors(): CSSSelector[]
  /** Get declaration list */
  getDeclarations(): CSSDeclaration[]
  /** Get selector text */
  getSelectorText(): string
}

/**
 * CSS selector
 */
export interface CSSSelector {
  /** Selector type/combinator */
  type: CSSSelectorType
  /** Convert to CSS text */
  toString(): string
}

/**
 * CSS declaration (property: value)
 */
export interface CSSDeclaration {
  /** Property name */
  property: string
  /** Property value */
  value: string
  /** Is !important */
  important: boolean
  /** Convert to CSS text */
  toString(): string
}

/**
 * CSS color value
 */
export interface CSSColor {
  /** Red component (0-255) */
  red: number
  /** Green component (0-255) */
  green: number
  /** Blue component (0-255) */
  blue: number
  /** Alpha component (0-1) */
  alpha?: number
  /** Original color string */
  original: string
}

/**
 * CSS parsing capabilities
 */
export interface LibcrocoCapabilities {
  /** Basic CSS parsing available */
  cssParser: boolean
  /** XML parsing available (requires libxml2) */
  xmlParser: boolean
  /** SIMD optimizations available */
  simdOptimizations: boolean
  /** Version string */
  version: string
}

/**
 * CSS validation result
 */
export interface CSSValidationResult {
  /** Is CSS valid */
  valid: boolean
  /** Validation errors */
  errors: CSSValidationError[]
  /** Validation warnings */
  warnings: CSSValidationError[]
}

/**
 * CSS validation error/warning
 */
export interface CSSValidationError {
  /** Error message */
  message: string
  /** Line number in CSS */
  line?: number
  /** Column number in CSS */
  column?: number
  /** Error severity */
  severity: 'error' | 'warning'
}

/**
 * CSS tokenization result
 */
export interface CSSTokenizeResult {
  /** Success status */
  success: boolean
  /** Array of tokens */
  tokens: CSSToken[]
  /** Tokenization error if failed */
  error?: string
  /** Performance metrics */
  metrics?: {
    tokenizeTime: number
    simdUsed: boolean
  }
}