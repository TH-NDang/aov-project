import assert from "node:assert/strict"
import { test } from "node:test"
import {
  inkCoverage,
  redrawLogo,
  redrawSources,
  redrawSvg,
  type LogoPixels,
} from "../src/features/tournaments/model/logo-redraw"

/** A logo of `width` × `height` painted by `paint`, which gives each pixel's RGBA. */
function logo(width: number, height: number, paint: (x: number, y: number) => [number, number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(paint(x, y), (y * width + x) * 4)
  return { width, height, data } satisfies LogoPixels
}

const RED: [number, number, number, number] = [227, 16, 26, 255]
const WHITE: [number, number, number, number] = [255, 255, 255, 255]
const CLEAR: [number, number, number, number] = [0, 0, 0, 0]

/** Every closed outline of the path, as its points in order. */
function loops(d: string) {
  return d
    .split("M")
    .slice(1)
    .map((part) => {
      const numbers = part
        .replace(/[A-Za-z]/g, " ")
        .trim()
        .split(/[\s,]+/)
        .map(Number)
      const points: [number, number][] = []
      for (let index = 0; index + 1 < numbers.length; index += 2) points.push([numbers[index], numbers[index + 1]])
      return { points, closed: /Z\s*$/i.test(part) }
    })
}

function bounds(points: [number, number][]) {
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }
}

test("a coloured part is ink and a light part drawn on it is left open", () => {
  const ink = inkCoverage(logo(3, 1, (x) => [RED, WHITE, CLEAR][x]))
  assert.equal(ink[0], 1)
  assert.equal(ink[1], 0)
  assert.equal(ink[2], 0)
  assert.equal(
    inkCoverage(
      logo(1, 1, () => WHITE),
      { white: 1 },
    )[0],
    1,
    "white 1 keeps every part as ink",
  )
})

test("drawn in light lines, a dark mascot keeps its grey and white parts and opens its black ones", () => {
  const GREY: [number, number, number, number] = [36, 38, 44, 255]
  const BLACK: [number, number, number, number] = [6, 6, 8, 255]
  const ink = inkCoverage(
    logo(4, 1, (x) => [GREY, BLACK, WHITE, CLEAR][x]),
    { ink: "LIGHT" },
  )
  assert.deepEqual(
    [...ink].map((value) => Math.round(value)),
    [1, 0, 1, 0],
  )
})

test("a line around the whole logo closes a mascot whose edge is black", () => {
  const badge = logo(30, 30, (x, y) => (x >= 3 && x < 27 && y >= 3 && y < 27 ? [6, 6, 8, 255] : CLEAR))
  assert.equal(redrawLogo(badge, { ink: "LIGHT" }).d, "", "black alone leaves nothing to draw")
  const outlined = loops(redrawLogo(badge, { ink: "LIGHT", outline: 0.06 }).d)
  assert.equal(outlined.length, 2, "a ring: the edge of the logo and the edge of its open inside")
})

test("a block with a letter-sized hole comes back as two closed outlines in the logo's own pixels", () => {
  const block = logo(40, 30, (x, y) =>
    x < 5 || x >= 35 || y < 5 || y >= 25 ? CLEAR : x >= 15 && x < 25 && y >= 10 && y < 20 ? WHITE : RED,
  )
  const redraw = redrawLogo(block)

  assert.equal(redraw.width, 40)
  assert.equal(redraw.height, 30)
  const outlines = loops(redraw.d)
  assert.equal(outlines.length, 2)
  assert.ok(outlines.every((outline) => outline.closed))
  const [outer, inner] = outlines.map((outline) => bounds(outline.points)).sort((a, b) => a.left - b.left)
  for (const [actual, expected] of [
    [outer.left, 5],
    [outer.right, 35],
    [outer.top, 5],
    [outer.bottom, 25],
    [inner.left, 15],
    [inner.right, 25],
    [inner.top, 10],
    [inner.bottom, 20],
  ])
    assert.ok(Math.abs(actual - expected) < 0.75, `${actual} is near ${expected}`)
})

test("a square keeps its corners sharp rather than rounding them off", () => {
  const square = redrawLogo(logo(24, 24, (x, y) => (x >= 4 && x < 20 && y >= 4 && y < 20 ? RED : CLEAR)))
  const [outline] = loops(square.d)
  for (const [cx, cy] of [
    [4, 4],
    [20, 4],
    [20, 20],
    [4, 20],
  ]) {
    const nearest = Math.min(...outline.points.map(([x, y]) => Math.hypot(x - cx, y - cy)))
    assert.ok(nearest < 0.9, `a point lies near the corner ${cx},${cy} (${nearest.toFixed(2)})`)
  }
})

test("a large logo is redrawn on a coarser grid and still fills its own size", () => {
  const disc = redrawLogo(logo(400, 400, (x, y) => (Math.hypot(x - 200, y - 200) < 150 ? RED : CLEAR)))
  const outline = bounds(loops(disc.d)[0].points)
  assert.ok(Math.abs(outline.left - 50) < 1 && Math.abs(outline.right - 350) < 1)
  assert.match(redrawSvg(disc, 1024), /^<svg [^>]*viewBox="0 0 400 400" width="1024" height="1024">/)
  assert.match(redrawSvg(disc), /fill-rule="evenodd"/)
})

test("a redraw starts from the version a plate of that ink shows, and only the light-ground one opens its white", () => {
  assert.deepEqual(redrawSources("light.png", "dark.png", "white"), [
    { url: "dark.png", dark: true },
    { url: "light.png", dark: false },
  ])
  assert.deepEqual(redrawSources("light.png", "dark.png", "black")[0], { url: "light.png", dark: false })
  assert.deepEqual(redrawSources("same.png", "same.png", "white"), [{ url: "same.png", dark: false }])
  assert.deepEqual(redrawSources("", "dark.png", "black"), [{ url: "dark.png", dark: true }])
})
