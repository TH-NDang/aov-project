import assert from "node:assert/strict"
import test from "node:test"
import { ARCANA_DISC_BOX, ARCANA_MARK_SYMBOLS, ARCANA_MARK_TONES } from "../src/lib/arcana-marks.ts"
import { ARCANA_SYMBOLS } from "../src/lib/arcana-symbols.ts"

const numbers = (path) => path.match(/-?\d+(\.\d+)?/g).map(Number)

test("every group of arcana that look alike has a symbol of its own", () => {
  for (const [color, symbols] of Object.entries(ARCANA_SYMBOLS)) {
    assert.deepEqual(Object.keys(ARCANA_MARK_SYMBOLS[color]).sort(), [...symbols].sort(), color)
    const drawn = new Set(symbols.map((symbol) => ARCANA_MARK_SYMBOLS[color][symbol].path))
    assert.equal(drawn.size, symbols.length, `${color}: each group is drawn apart`)
  }
})

test("each symbol is plain path data that its square box holds, inside the game's disc", () => {
  const [left, top, width] = ARCANA_DISC_BOX
  for (const [color, shapes] of Object.entries(ARCANA_MARK_SYMBOLS)) {
    for (const [symbol, { box, path }] of Object.entries(shapes)) {
      const name = `${color} ${symbol}`
      assert.match(path, /^M[-\d. MLCZ]+Z$/, `${name}: only absolute moves, lines, curves and closes`)
      const [x0, y0, side, sideAgain] = box
      assert.equal(side, sideAgain, `${name}: the box is square`)
      assert.ok(x0 >= left && y0 >= top && x0 + side <= left + width && y0 + side <= top + width, name)
      const values = numbers(path)
      assert.equal(values.length % 2, 0, name)
      for (let index = 0; index < values.length; index += 2) {
        const [x, y] = [values[index], values[index + 1]]
        assert.ok(x >= x0 && x <= x0 + side && y >= y0 && y <= y0 + side, `${name}: ${x},${y} outside its box`)
        assert.ok(Math.hypot(x - 64, y - 64) <= 47, `${name}: ${x},${y} outside the disc`)
      }
    }
  }
})

test("each color keeps the game's tones, the symbol lighter than its disc", () => {
  const light = (hex) => {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  for (const [color, tone] of Object.entries(ARCANA_MARK_TONES)) {
    for (const value of Object.values(tone)) assert.match(value, /^#[0-9a-f]{6}$/, color)
    assert.ok(light(tone.bottom) > light(tone.glow) && light(tone.glow) > light(tone.disc), color)
    assert.ok(light(tone.disc) > light(tone.edge), color)
  }
})
