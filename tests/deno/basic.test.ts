import { assert, assertEquals, assertExists } from "@std/assert"
import Libcroco from "../../src/lib/index.ts"

Deno.test("Libcroco initialization", async () => {
  const libcroco = new Libcroco()
  await libcroco.initialize()
  assertExists(libcroco)
  assert(libcroco.isInitialized())
  libcroco.cleanup()
})

Deno.test("Libcroco capabilities", async () => {
  const libcroco = new Libcroco()
  await libcroco.initialize()

  const caps = libcroco.getCapabilities()
  assertExists(caps)
  assert(caps.cssParser)
  assertEquals(typeof caps.version, "string")
  assert(caps.version.length > 0)

  libcroco.cleanup()
})

Deno.test("Basic CSS parsing", async () => {
  const libcroco = new Libcroco()
  await libcroco.initialize()

  const testCSS = "body { color: red; font-size: 16px; }"
  const result = libcroco.parseCSS(testCSS)

  assertEquals(result.success, true)
  assertExists(result.stylesheet)
  assertExists(result.metrics)
  assert(result.metrics.parseTime >= 0)

  result.stylesheet?.destroy()
  libcroco.cleanup()
})

Deno.test("CSS tokenization", async () => {
  const libcroco = new Libcroco()
  await libcroco.initialize()

  const testCSS = "h1 { color: blue; }"
  const result = libcroco.tokenizeCSS(testCSS)

  assertEquals(result.success, true)
  assert(result.tokens.length > 0)
  assertExists(result.metrics)

  // Should find identifier, brace, property, colon, value, etc.
  assert(result.tokens.length >= 5)

  libcroco.cleanup()
})

Deno.test("CSS validation", async () => {
  const libcroco = new Libcroco()
  await libcroco.initialize()

  const validCSS = "p { margin: 10px; }"
  const invalidCSS = "p { margin 10px; }" // Missing colon

  const validResult = libcroco.validateCSS(validCSS)
  const invalidResult = libcroco.validateCSS(invalidCSS)

  assertEquals(validResult.valid, true)
  assertEquals(invalidResult.valid, false)

  libcroco.cleanup()
})

Deno.test("Color parsing", async () => {
  const libcroco = new Libcroco()
  await libcroco.initialize()

  // Test hex colors
  const red = libcroco.parseColor("#ff0000")
  assertExists(red)
  assertEquals(red.red, 255)
  assertEquals(red.green, 0)
  assertEquals(red.blue, 0)

  const shortBlue = libcroco.parseColor("#00f")
  assertExists(shortBlue)
  assertEquals(shortBlue.red, 0)
  assertEquals(shortBlue.green, 0)
  assertEquals(shortBlue.blue, 255)

  // Test invalid color
  const invalid = libcroco.parseColor("invalid")
  assertEquals(invalid, null)

  libcroco.cleanup()
})

Deno.test("SIMD optimizations", async () => {
  const libcroco = new Libcroco({ simdOptimizations: true })
  await libcroco.initialize()

  const caps = libcroco.getCapabilities()

  // SIMD may or may not be available depending on build
  if (caps.simdOptimizations) {
    console.log("✅ SIMD optimizations available")

    const testCSS = "body { color: red; }".repeat(100)
    const result = libcroco.parseCSS(testCSS)

    assertEquals(result.success, true)
    // Note: SIMD usage depends on content size and browser support
  } else {
    console.log("ℹ️ SIMD optimizations not available in this build")
  }

  libcroco.cleanup()
})

Deno.test("Large CSS parsing performance", async () => {
  const libcroco = new Libcroco()
  await libcroco.initialize()

  // Generate larger CSS content
  const largeCSS = Array.from({ length: 50 }, (_, i) => `
    .class-${i} {
      color: #${i.toString(16).padStart(6, '0')};
      font-size: ${12 + i}px;
      margin: ${i}px;
      padding: ${i * 2}px;
    }
  `).join('\n')

  const startTime = performance.now()
  const result = libcroco.parseCSS(largeCSS)
  const parseTime = performance.now() - startTime

  assertEquals(result.success, true)
  assertExists(result.stylesheet)
  assert(parseTime > 0)

  console.log(`Large CSS parse time: ${parseTime.toFixed(2)}ms`)
  console.log(`Throughput: ${((largeCSS.length / 1024) / (parseTime / 1000)).toFixed(1)} KB/s`)

  result.stylesheet?.destroy()
  libcroco.cleanup()
})

Deno.test("Memory management", async () => {
  const libcroco = new Libcroco()
  await libcroco.initialize()

  // Parse multiple stylesheets to test memory management
  for (let i = 0; i < 10; i++) {
    const css = `.test-${i} { color: red; font-size: ${i + 12}px; }`
    const result = libcroco.parseCSS(css)

    assertEquals(result.success, true)

    // Properly cleanup stylesheet
    result.stylesheet?.destroy()
  }

  libcroco.cleanup()
})