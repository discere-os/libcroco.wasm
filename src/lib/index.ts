/**
 * WebAssembly port of libcroco - CSS2 parsing and manipulation library
 * Copyright (c) 2002-2003 Dodji Seketeli <dodji@seketeli.org>
 * Copyright (c) 2025 Superstruct Ltd, New Zealand
 * Licensed under LGPL-2.1
 */

import type {
  LibcrocoOptions,
  CSSParseResult,
  CSSStylesheet,
  CSSStatement,
  CSSRuleset,
  CSSDeclaration,
  CSSSelector,
  CSSColor,
  LibcrocoCapabilities,
  CSSValidationResult,
  CSSTokenizeResult,
  CSSToken,
  CSSStatementType
} from './types.ts'

import { CSSTokenType } from './types.ts'

export default class Libcroco {
  private module: any = null
  private initialized = false
  private capabilities: LibcrocoCapabilities | null = null

  constructor(private options: LibcrocoOptions = {}) {
    this.options = {
      simdOptimizations: true,
      maxMemoryMB: 64,
      xmlSupport: true,
      ...options
    }
  }

  /**
   * Initialize the libcroco WASM module
   */
  async initialize(): Promise<void> {
    if (this.initialized) return

    try {
      const wasmBinary = await this.loadWasmBinary()
      const moduleFactory = await this.loadModuleFactory()

      this.module = await moduleFactory({
        wasmBinary,
        locateFile: (path: string) => {
          if (path.endsWith('.wasm')) {
            return new URL('../../install/wasm/' + path, import.meta.url).href
          }
          return path
        }
      })

      // Initialize dependencies (for SIDE_MODULE, this loads glib via dlopen)
      const initResult = this.module._libcroco_init_deps()
      if (!initResult) {
        throw new Error('Failed to initialize libcroco dependencies')
      }

      // Setup function bindings
      this.setupBindings()

      // Get capabilities
      this.capabilities = this.getCapabilities()

      this.initialized = true
    } catch (error) {
      throw new Error(`Failed to initialize libcroco: ${error}`)
    }
  }

  private async loadWasmBinary(): Promise<ArrayBuffer | undefined> {
    if (typeof globalThis.Deno !== 'undefined') {
      try {
        const wasmPath = new URL('../../install/wasm/libcroco-main.wasm', import.meta.url).pathname
        const wasmBuffer = await Deno.readFile(wasmPath)
        return wasmBuffer.buffer
      } catch (error) {
        console.warn('Failed to load local WASM binary:', error)
        return undefined
      }
    }

    // Web/CDN runtime - try CDN locations
    const cdnUrls = [
      'https://wasm.discere.cloud/libcroco/latest/main/',
      'https://cdn.jsdelivr.net/npm/@discere-os/libcroco.wasm/dist/'
    ]

    for (const url of cdnUrls) {
      try {
        const response = await fetch(`${url}libcroco-main.wasm`)
        if (response.ok) {
          return await response.arrayBuffer()
        }
      } catch { continue }
    }

    // Fallback to undefined for embedded WASM
    return undefined
  }

  private async loadModuleFactory(): Promise<any> {
    if (typeof globalThis.Deno !== 'undefined') {
      const moduleFactory = (await import('../../install/wasm/libcroco-main.js')).default
      return moduleFactory
    }

    // Web/CDN runtime - try CDN locations
    const cdnUrls = [
      'https://wasm.discere.cloud/libcroco/latest/main/',
      'https://cdn.jsdelivr.net/npm/@discere-os/libcroco.wasm/dist/'
    ]

    for (const url of cdnUrls) {
      try {
        const moduleFactory = (await import(`${url}libcroco-main.js`)).default
        return moduleFactory
      } catch { continue }
    }

    throw new Error('Failed to load module factory from any source')
  }

  private setupBindings(): void {
    try {
      // Core CSS parsing functions
      this._parseStylesheetFromBuffer = this.module.cwrap('libcroco_parse_css_buffer', 'number', ['string', 'number'])
      this._destroyStylesheet = this.module.cwrap('libcroco_destroy_stylesheet', null, ['number'])
      this._getStylesheetRuleCount = this.module.cwrap('libcroco_stylesheet_get_rule_count', 'number', ['number'])
      this._getStylesheetRule = this.module.cwrap('libcroco_stylesheet_get_rule', 'number', ['number', 'number'])

      // SIMD functions
      this._cssParseSimd = this.module.cwrap('css_parse_simd', 'number', ['string', 'number', 'number', 'number'])
      this._cssTokenizeSimd = this.module.cwrap('css_tokenize_simd', 'number', ['string', 'number', 'number', 'number'])
      this._cssValidateSimd = this.module.cwrap('css_validate_simd', 'number', ['string', 'number'])
      this._cssSimdAvailable = this.module.cwrap('css_simd_available', 'number', [])

      // Utility functions
      this._getVersion = this.module.cwrap('libcroco_get_version', 'number', [])
      this._getCapabilities = this.module.cwrap('libcroco_get_capabilities', 'number', [])
      this._malloc = this.module.cwrap('malloc', 'number', ['number'])
      this._free = this.module.cwrap('free', null, ['number'])

      console.log('✅ Function bindings completed successfully')
    } catch (error) {
      console.error('❌ Error setting up function bindings:', error)
      throw error
    }
  }

  /**
   * Get library capabilities
   */
  getCapabilities(): LibcrocoCapabilities {
    if (!this.module) {
      throw new Error('WASM module not loaded')
    }

    const caps = this._getCapabilities()
    const versionPtr = this._getVersion()
    const version = this.module.UTF8ToString(versionPtr)

    return {
      cssParser: (caps & 1) !== 0,
      xmlParser: (caps & 2) !== 0,
      simdOptimizations: (caps & 4) !== 0,
      version: version
    }
  }

  /**
   * Parse CSS stylesheet from string
   */
  parseCSS(cssText: string): CSSParseResult {
    if (!this.module) {
      throw new Error('WASM module not loaded')
    }

    const startTime = performance.now()

    try {
      // Use SIMD parsing if available and enabled
      if (this.options.simdOptimizations && this.capabilities?.simdOptimizations) {
        const simdResult = this._cssParseSimd(cssText, cssText.length, 0, 0)
        if (simdResult > 0) {
          // SIMD parsing succeeded, create stylesheet wrapper
          const stylesheet = new LibcrocoStylesheet(this.module, simdResult, this)
          return {
            success: true,
            stylesheet,
            ruleCount: stylesheet.getRuleCount(),
            metrics: {
              parseTime: performance.now() - startTime,
              simdUsed: true,
              memoryUsed: cssText.length * 4 // Rough estimate
            }
          }
        }
      }

      // Fallback to regular parsing
      const stylesheetPtr = this._parseStylesheetFromBuffer(cssText, cssText.length)
      if (!stylesheetPtr) {
        return {
          success: false,
          error: 'Failed to parse CSS'
        }
      }

      const stylesheet = new LibcrocoStylesheet(this.module, stylesheetPtr, this)
      return {
        success: true,
        stylesheet,
        ruleCount: stylesheet.getRuleCount(),
        metrics: {
          parseTime: performance.now() - startTime,
          simdUsed: false,
          memoryUsed: cssText.length * 2
        }
      }

    } catch (error) {
      return {
        success: false,
        error: `Parse error: ${error}`
      }
    }
  }

  /**
   * Tokenize CSS text
   */
  tokenizeCSS(cssText: string): CSSTokenizeResult {
    if (!this.module) {
      throw new Error('WASM module not loaded')
    }

    const startTime = performance.now()

    try {
      // Allocate token array (estimate max tokens)
      const maxTokens = Math.min(cssText.length / 4, 10000)
      const tokenSize = 32 // Approximate size of CSSToken struct
      const tokensPtr = this._malloc(maxTokens * tokenSize)

      if (!tokensPtr) {
        throw new Error('Failed to allocate memory for tokens')
      }

      const tokenCount = this._cssTokenizeSimd(cssText, cssText.length, tokensPtr, maxTokens)

      if (tokenCount < 0) {
        this._free(tokensPtr)
        return {
          success: false,
          tokens: [],
          error: 'Tokenization failed'
        }
      }

      // Extract tokens from memory
      const tokens: CSSToken[] = []
      for (let i = 0; i < tokenCount; i++) {
        const tokenPtr = tokensPtr + (i * tokenSize)
        const type = this.module.HEAP32[tokenPtr >> 2] as CSSTokenType
        const startPtr = this.module.HEAP32[(tokenPtr + 4) >> 2]
        const length = this.module.HEAP32[(tokenPtr + 8) >> 2]
        const numericValue = this.module.HEAPF64[(tokenPtr + 16) >> 3]

        const value = this.module.UTF8ToString(startPtr, length)

        tokens.push({
          type,
          value,
          numericValue: type === CSSTokenType.NUMBER || type === CSSTokenType.DIMENSION || type === CSSTokenType.PERCENTAGE
            ? numericValue : undefined,
          position: i
        })
      }

      this._free(tokensPtr)

      return {
        success: true,
        tokens,
        metrics: {
          tokenizeTime: performance.now() - startTime,
          simdUsed: this.capabilities?.simdOptimizations ?? false
        }
      }

    } catch (error) {
      return {
        success: false,
        tokens: [],
        error: `Tokenization error: ${error}`
      }
    }
  }

  /**
   * Validate CSS syntax
   */
  validateCSS(cssText: string): CSSValidationResult {
    if (!this.module) {
      throw new Error('WASM module not loaded')
    }

    try {
      const isValid = this._cssValidateSimd(cssText, cssText.length)

      return {
        valid: isValid === 1,
        errors: [],
        warnings: []
      }
    } catch (error) {
      return {
        valid: false,
        errors: [{
          message: `Validation error: ${error}`,
          severity: 'error'
        }],
        warnings: []
      }
    }
  }

  /**
   * Parse CSS color value
   */
  parseColor(colorString: string): CSSColor | null {
    // This would use cr_rgb_parse_from_buf in libcroco
    // For now, implement basic hex color parsing

    const hex6Match = colorString.match(/^#([0-9a-fA-F]{6})$/)
    if (hex6Match) {
      const hex = hex6Match[1]
      return {
        red: parseInt(hex.slice(0, 2), 16),
        green: parseInt(hex.slice(2, 4), 16),
        blue: parseInt(hex.slice(4, 6), 16),
        alpha: 1.0,
        original: colorString
      }
    }

    const hex3Match = colorString.match(/^#([0-9a-fA-F]{3})$/)
    if (hex3Match) {
      const hex = hex3Match[1]
      return {
        red: parseInt(hex[0] + hex[0], 16),
        green: parseInt(hex[1] + hex[1], 16),
        blue: parseInt(hex[2] + hex[2], 16),
        alpha: 1.0,
        original: colorString
      }
    }

    return null
  }

  /**
   * Check if library is initialized
   */
  isInitialized(): boolean {
    return this.initialized
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    if (this.module) {
      // Cleanup dependencies
      if (this.module._libcroco_cleanup_deps) {
        this.module._libcroco_cleanup_deps()
      }

      this.module = null
      this.initialized = false
      this.capabilities = null
    }
  }

  // Internal function references (set by setupBindings)
  public _parseStylesheetFromBuffer!: (css: string, length: number) => number
  public _destroyStylesheet!: (ptr: number) => void
  public _getStylesheetRuleCount!: (ptr: number) => number
  public _getStylesheetRule!: (ptr: number, index: number) => number
  private _cssParseSimd!: (css: string, length: number, resultPtr: number, resultSize: number) => number
  private _cssTokenizeSimd!: (css: string, length: number, tokensPtr: number, maxTokens: number) => number
  private _cssValidateSimd!: (css: string, length: number) => number
  private _cssSimdAvailable!: () => number
  private _getVersion!: () => number
  private _getCapabilities!: () => number
  private _malloc!: (size: number) => number
  private _free!: (ptr: number) => void
}

/**
 * Internal wrapper for CSS stylesheet
 */
class LibcrocoStylesheet implements CSSStylesheet {
  constructor(
    private module: any,
    private ptr: number,
    private libcroco: Libcroco
  ) {}

  getRuleCount(): number {
    return this.libcroco._getStylesheetRuleCount(this.ptr)
  }

  getRule(index: number): CSSStatement | null {
    const rulePtr = this.libcroco._getStylesheetRule(this.ptr, index)
    if (!rulePtr) return null

    return new LibcrocoStatement(this.module, rulePtr, this.libcroco)
  }

  getAllRules(): CSSStatement[] {
    const count = this.getRuleCount()
    const rules: CSSStatement[] = []

    for (let i = 0; i < count; i++) {
      const rule = this.getRule(i)
      if (rule) rules.push(rule)
    }

    return rules
  }

  toString(): string {
    // This would use cr_stylesheet_dump in libcroco
    return '[CSS Stylesheet]'
  }

  destroy(): void {
    if (this.ptr) {
      this.libcroco._destroyStylesheet(this.ptr)
      this.ptr = 0
    }
  }
}

/**
 * Internal wrapper for CSS statements
 */
class LibcrocoStatement implements CSSStatement {
  constructor(
    private module: any,
    private ptr: number,
    private libcroco: Libcroco
  ) {}

  get type(): CSSStatementType {
    // Get statement type from memory
    return this.module.HEAP32[this.ptr >> 2] as CSSStatementType
  }

  toString(): string {
    return '[CSS Statement]'
  }
}

// Export types
export * from './types.ts'