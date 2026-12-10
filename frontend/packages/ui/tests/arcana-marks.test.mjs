import assert from "node:assert/strict"
import test from "node:test"
import { ARCANA_DISC_BOX, ARCANA_MARK_SYMBOLS, ARCANA_MARK_TONES, ARCANA_SYMBOL_LINE } from "../src/lib/arcana-marks.ts"
import { ARCANA_SYMBOLS } from "../src/lib/arcana-symbols.ts"

const numbers = (path) => path.match(/-?\d+(\.\d+)?/g).map(Number)

test("every group of arcana that look alike has a symbol of its own", () => {
  for (const [color, symbols] of Object.entries(ARCANA_SYMBOLS)) {
    assert.deepEqual(Object.keys(ARCANA_MARK_SYMBOLS[color]).sort(), [...symbols].sort(), color)
    const drawn = new Set(symbols.map((symbol) => ARCANA_MARK_SYMBOLS[color][symbol].path))
    assert.equal(drawn.size, symbols.length, `${color}: each group is drawn apart`)
  }
})

test("each symbol is plain path data that its square box holds with room for its line, inside the game's disc", () => {
  const [left, top, width] = ARCANA_DISC_BOX
  for (const [color, shapes] of Object.entries(ARCANA_MARK_SYMBOLS)) {
    for (const [symbol, { box, path, holes = "", line = "" }] of Object.entries(shapes)) {
      const name = `${color} ${symbol}`
      for (const part of [path, holes, line].filter(Boolean)) {
        assert.match(part, /^M[-\d. MLCZ]+Z$/, `${name}: only absolute moves, lines, curves and closes`)
      }
      const [x0, y0, side, sideAgain] = box
      assert.equal(side, sideAgain, `${name}: the box is square`)
      // A traced line is drawn as it is; the plain one needs room around the outline.
      const reach = line ? 0 : (ARCANA_SYMBOL_LINE.gap + ARCANA_SYMBOL_LINE.width) * side
      assert.ok(x0 >= left && y0 >= top && x0 + side <= left + width && y0 + side <= top + width, name)
      const values = numbers(path + line)
      assert.equal(values.length % 2, 0, name)
      for (let index = 0; index < values.length; index += 2) {
        const [x, y] = [values[index], values[index + 1]]
        const inside = x - reach >= x0 && x + reach <= x0 + side && y - reach >= y0 && y + reach <= y0 + side
        assert.ok(inside, `${name}: ${x},${y} leaves no room for its line`)
        assert.ok(Math.hypot(x - 64, y - 64) <= 47, `${name}: ${x},${y} outside the disc`)
      }
    }
  }
})

test("the blades keep the guard and grip the game draws around them", () => {
  for (const color of ["RED", "GREEN"]) {
    const { path, line } = ARCANA_MARK_SYMBOLS[color].feather
    assert.ok(line, color)
    const lowest = (data) => Math.max(...numbers(data).filter((_, index) => index % 2 === 1))
    assert.ok(lowest(line) > lowest(path) + 8, `${color}: the grip reaches well below the blade`)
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
    assert.ok(light(tone.top) > light(tone.line) && light(tone.line) > light(tone.disc), `${color}: the line is dimmer`)
  }
})
