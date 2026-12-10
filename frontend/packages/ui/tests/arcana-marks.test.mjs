import assert from "node:assert/strict"
import test from "node:test"
import { ARCANA_MARK_BOX, ARCANA_MARK_GEM, ARCANA_MARK_PICTURES, ARCANA_MARK_TONES } from "../src/lib/arcana-marks.ts"
import { ARCANA_SYMBOLS } from "../src/lib/arcana-symbols.ts"

const [left, top, width, height] = ARCANA_MARK_BOX

const numbers = (path) => path.match(/-?\d+(\.\d+)?/g).map(Number)

test("every group of arcana that look alike has a mark of its own", () => {
  for (const [color, symbols] of Object.entries(ARCANA_SYMBOLS)) {
    assert.deepEqual(Object.keys(ARCANA_MARK_PICTURES[color]).sort(), [...symbols].sort(), color)
    const drawn = new Set(symbols.map((symbol) => ARCANA_MARK_PICTURES[color][symbol].symbol))
    assert.equal(drawn.size, symbols.length, `${color}: each group is drawn apart`)
  }
})

test("each mark is plain path data inside the disc", () => {
  for (const [color, pictures] of Object.entries(ARCANA_MARK_PICTURES)) {
    for (const [symbol, picture] of Object.entries(pictures)) {
      for (const [part, path] of Object.entries(picture)) {
        const name = `${color} ${symbol} ${part}`
        assert.match(path, /^M[-\d. MLZ]+Z$/, `${name}: only absolute moves, lines and closes`)
        const values = numbers(path)
        assert.equal(values.length % 2, 0, name)
        for (let index = 0; index < values.length; index += 2) {
          const [x, y] = [values[index], values[index + 1]]
          assert.ok(x >= left && x <= left + width && y >= top && y <= top + height, `${name}: ${x},${y} outside`)
          // The rim is drawn by the mark itself; the picture stays inside it.
          assert.ok(Math.hypot(x - 64, y - 64) <= 48, `${name}: ${x},${y} reaches the rim`)
        }
      }
    }
  }
  for (const path of Object.values(ARCANA_MARK_GEM)) {
    for (const value of numbers(path)) assert.ok(value >= left && value <= left + width)
  }
})

test("each color keeps the game's tones, the symbol lighter than its disc", () => {
  const light = (hex) => {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  for (const [color, tone] of Object.entries(ARCANA_MARK_TONES)) {
    for (const value of Object.values(tone)) assert.match(value, /^#[0-9a-f]{6}$/, color)
    assert.ok(light(tone.top) > light(tone.line) && light(tone.line) > light(tone.disc), color)
    assert.ok(light(tone.disc) > light(tone.edge), color)
  }
})
