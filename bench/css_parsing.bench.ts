import Libcroco from "../src/lib/index.ts"

// Initialize libcroco for benchmarks
let libcroco: Libcroco

await (async () => {
  libcroco = new Libcroco({
    simdOptimizations: true,
    maxMemoryMB: 256
  })
  await libcroco.initialize()
  console.log("🚀 Libcroco initialized for benchmarks")
  console.log(`SIMD available: ${libcroco.getCapabilities().simdOptimizations}`)
})()

// Test CSS samples
const smallCSS = `
body { color: red; font-size: 16px; }
.header { background: #333; color: white; }
p { margin: 10px; padding: 5px; }
`

const mediumCSS = Array.from({ length: 50 }, (_, i) => `
.component-${i} {
  color: #${i.toString(16).padStart(6, '0')};
  font-size: ${12 + i}px;
  margin: ${i}px ${i * 2}px;
  padding: ${i + 5}px;
  background: rgba(${i * 5}, ${i * 3}, ${i * 2}, 0.8);
  border: ${Math.max(1, i / 10)}px solid #ddd;
  border-radius: ${i % 10}px;
}

.component-${i}:hover {
  background: rgba(${i * 6}, ${i * 4}, ${i * 3}, 1.0);
  transform: scale(${1 + i * 0.001});
}
`).join('\n')

const largeCSS = Array.from({ length: 200 }, (_, i) => `
/* Section ${i} */
.section-${i} {
  display: flex;
  flex-direction: ${i % 2 === 0 ? 'row' : 'column'};
  justify-content: ${['flex-start', 'center', 'flex-end', 'space-between'][i % 4]};
  align-items: ${['flex-start', 'center', 'flex-end', 'stretch'][i % 4]};
  width: ${100 - (i % 50)}%;
  height: ${200 + i * 2}px;
  margin: ${i % 20}px auto;
  padding: ${i % 15}px ${(i % 15) * 2}px;
  background: linear-gradient(${i * 2}deg, #${(i * 123 % 0xffffff).toString(16).padStart(6, '0')}, #${((i * 456) % 0xffffff).toString(16).padStart(6, '0')});
  border: ${Math.max(1, i % 5)}px solid #${((i * 789) % 0xffffff).toString(16).padStart(6, '0')};
  border-radius: ${i % 20}px ${(i + 5) % 20}px;
  box-shadow: ${i % 10}px ${(i + 2) % 10}px ${(i + 5) % 15}px rgba(0, 0, 0, ${0.1 + (i % 10) * 0.05});
  transition: all ${0.2 + (i % 5) * 0.1}s ease-in-out;
}

.section-${i} .item {
  flex: 1 1 ${30 + (i % 40)}%;
  margin: ${i % 8}px;
  padding: ${i % 12}px;
  font-size: ${12 + (i % 10)}px;
  line-height: ${1.2 + (i % 5) * 0.1};
  color: #${((0xffffff - i * 321) % 0xffffff).toString(16).padStart(6, '0')};
  text-align: ${['left', 'center', 'right', 'justify'][i % 4]};
}

@media (max-width: ${768 + i * 2}px) {
  .section-${i} {
    flex-direction: column;
    width: 100%;
    padding: ${Math.max(5, i % 15)}px;
  }
}

@media (min-width: ${1200 + i * 3}px) {
  .section-${i} {
    max-width: ${1200 + i * 10}px;
  }
}
`).join('\n')

// Benchmark: Small CSS parsing
Deno.bench("Small CSS parsing (basic)", { group: "parsing" }, () => {
  const result = libcroco.parseCSS(smallCSS)
  result.stylesheet?.destroy()
})

// Benchmark: Medium CSS parsing
Deno.bench("Medium CSS parsing (~50 rules)", { group: "parsing" }, () => {
  const result = libcroco.parseCSS(mediumCSS)
  result.stylesheet?.destroy()
})

// Benchmark: Large CSS parsing
Deno.bench("Large CSS parsing (~200 rules)", { group: "parsing" }, () => {
  const result = libcroco.parseCSS(largeCSS)
  result.stylesheet?.destroy()
})

// Benchmark: CSS tokenization
Deno.bench("CSS tokenization (small)", { group: "tokenization" }, () => {
  const result = libcroco.tokenizeCSS(smallCSS)
  // Tokens are automatically cleaned up
})

Deno.bench("CSS tokenization (medium)", { group: "tokenization" }, () => {
  const result = libcroco.tokenizeCSS(mediumCSS)
})

Deno.bench("CSS tokenization (large)", { group: "tokenization" }, () => {
  const result = libcroco.tokenizeCSS(largeCSS)
})

// Benchmark: CSS validation
Deno.bench("CSS validation (small)", { group: "validation" }, () => {
  libcroco.validateCSS(smallCSS)
})

Deno.bench("CSS validation (medium)", { group: "validation" }, () => {
  libcroco.validateCSS(mediumCSS)
})

Deno.bench("CSS validation (large)", { group: "validation" }, () => {
  libcroco.validateCSS(largeCSS)
})

// Benchmark: Color parsing
const testColors = ["#ff0000", "#00ff00", "#0000ff", "#ffffff", "#000000", "#123456", "#abcdef", "#f0f", "#abc"]

Deno.bench("Color parsing", { group: "colors" }, () => {
  for (const color of testColors) {
    libcroco.parseColor(color)
  }
})

// Benchmark: Repeated parsing (memory stress test)
Deno.bench("Repeated parsing (memory test)", { group: "memory" }, () => {
  for (let i = 0; i < 10; i++) {
    const css = `.test-${i} { color: #${i.toString(16).padStart(6, '0')}; }`
    const result = libcroco.parseCSS(css)
    result.stylesheet?.destroy()
  }
})

// Benchmark: Mixed operations
Deno.bench("Mixed operations workflow", { group: "workflow" }, () => {
  // Simulate real-world usage pattern
  const css = `.dynamic-${Math.random().toString(36)} {
    color: #${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')};
    font-size: ${12 + Math.floor(Math.random() * 20)}px;
  }`

  // Parse
  const parseResult = libcroco.parseCSS(css)

  // Tokenize
  const tokenResult = libcroco.tokenizeCSS(css)

  // Validate
  const validResult = libcroco.validateCSS(css)

  // Cleanup
  parseResult.stylesheet?.destroy()
})

// Cleanup after benchmarks
globalThis.addEventListener("unload", () => {
  console.log("🧹 Cleaning up libcroco...")
  libcroco?.cleanup()
})