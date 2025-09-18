#!/usr/bin/env -S deno run --allow-read --allow-write

import Libcroco from "./src/lib/index.ts"

async function demo() {
  console.log("📦 libcroco.wasm Demo")
  console.log("=" + "=".repeat(50))

  const libcroco = new Libcroco({
    simdOptimizations: true,
    maxMemoryMB: 128,
    xmlSupport: true
  })

  console.log("🚀 Initializing libcroco...")
  await libcroco.initialize()
  console.log("✅ Library initialized")

  // Show capabilities
  const caps = libcroco.getCapabilities()
  console.log("🔧 Capabilities:")
  console.log(`   CSS Parser: ${caps.cssParser}`)
  console.log(`   XML Parser: ${caps.xmlParser}`)
  console.log(`   SIMD Optimizations: ${caps.simdOptimizations}`)
  console.log(`   Version: ${caps.version}`)
  console.log()

  // Test CSS parsing
  console.log("🎨 Testing CSS parsing...")

  const testCSS = `
    /* Test stylesheet */
    body {
      font-family: Arial, sans-serif;
      margin: 0;
      padding: 20px;
      background: #f0f0f0;
    }

    .header {
      color: #333;
      font-size: 24px;
      font-weight: bold;
    }

    .content p {
      line-height: 1.6;
      color: #666;
    }

    @media (max-width: 768px) {
      body {
        padding: 10px;
      }
    }
  `

  const startTime = performance.now()
  const parseResult = libcroco.parseCSS(testCSS)
  const parseTime = performance.now() - startTime

  console.log(`📊 Parse Result:`)
  console.log(`   Success: ${parseResult.success}`)
  if (parseResult.success) {
    console.log(`   Rules found: ${parseResult.ruleCount}`)
    console.log(`   Parse time: ${parseResult.metrics?.parseTime.toFixed(2)}ms`)
    console.log(`   SIMD used: ${parseResult.metrics?.simdUsed}`)
    console.log(`   Memory used: ~${Math.round((parseResult.metrics?.memoryUsed || 0) / 1024)}KB`)
  } else {
    console.log(`   Error: ${parseResult.error}`)
  }
  console.log()

  // Test CSS tokenization
  console.log("🔤 Testing CSS tokenization...")

  const simpleCSS = "h1 { color: red; font-size: 24px; }"
  const tokenResult = libcroco.tokenizeCSS(simpleCSS)

  console.log(`📊 Tokenization Result:`)
  console.log(`   Success: ${tokenResult.success}`)
  if (tokenResult.success) {
    console.log(`   Tokens found: ${tokenResult.tokens.length}`)
    console.log(`   Tokenize time: ${tokenResult.metrics?.tokenizeTime.toFixed(2)}ms`)
    console.log(`   SIMD used: ${tokenResult.metrics?.simdUsed}`)

    console.log("   First few tokens:")
    tokenResult.tokens.slice(0, 8).forEach((token, i) => {
      console.log(`     ${i}: ${token.type} = "${token.value.trim()}"`)
    })
  } else {
    console.log(`   Error: ${tokenResult.error}`)
  }
  console.log()

  // Test CSS validation
  console.log("✅ Testing CSS validation...")

  const validCSS = "body { color: blue; }"
  const invalidCSS = "body { color blue; }" // Missing colon

  const validResult = libcroco.validateCSS(validCSS)
  const invalidResult = libcroco.validateCSS(invalidCSS)

  console.log(`   Valid CSS: ${validResult.valid}`)
  console.log(`   Invalid CSS: ${invalidResult.valid}`)
  console.log()

  // Test color parsing
  console.log("🎨 Testing color parsing...")

  const colors = ["#ff0000", "#00FF00", "#00f", "#invalid"]
  colors.forEach(colorStr => {
    const color = libcroco.parseColor(colorStr)
    if (color) {
      console.log(`   ${colorStr} → RGB(${color.red}, ${color.green}, ${color.blue})`)
    } else {
      console.log(`   ${colorStr} → Invalid`)
    }
  })
  console.log()

  // Performance benchmark
  console.log("⚡ Performance benchmark...")

  const largeCSSContent = testCSS.repeat(100) // Create larger CSS
  const benchmarkRounds = 5

  let totalTime = 0
  let simdUsed = false

  for (let i = 0; i < benchmarkRounds; i++) {
    const start = performance.now()
    const result = libcroco.parseCSS(largeCSSContent)
    const time = performance.now() - start
    totalTime += time

    if (result.metrics?.simdUsed) simdUsed = true
  }

  const avgTime = totalTime / benchmarkRounds
  const throughput = (largeCSSContent.length / 1024) / (avgTime / 1000) // KB/s

  console.log(`   Average parse time: ${avgTime.toFixed(2)}ms`)
  console.log(`   Throughput: ${throughput.toFixed(1)} KB/s`)
  console.log(`   SIMD acceleration: ${simdUsed ? 'Active' : 'Not available'}`)
  console.log()

  // Cleanup
  libcroco.cleanup()
  console.log("🧹 Cleanup complete")

  console.log()
  console.log("🎉 Demo completed successfully!")
  console.log(`💡 Total execution time: ${(performance.now() - startTime).toFixed(2)}ms`)
}

if (import.meta.main) {
  try {
    await demo()
  } catch (error) {
    console.error("❌ Demo failed:", error)
    Deno.exit(1)
  }
}