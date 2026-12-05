import assert from "node:assert/strict"
import { test } from "node:test"
import { cutoutMatrix, plateInk, plateLook, plateRgb } from "../src/lib/team-plate.ts"

const LIGHT = "https://img.athahub.com/assets/a/light.png"
const DARK = "https://img.athahub.com/assets/b/dark.png"

test("a team without a colour of its own has no plate", () => {
  assert.equal(plateLook({ logoUrl: LIGHT }), null)
  assert.equal(plateLook({ brandColor: "red", logoUrl: LIGHT }), null)
  assert.equal(plateLook(null), null)
})

test("a light colour takes black ink and a dark or vivid one white ink", () => {
  assert.equal(plateInk("#f5c400"), "black")
  assert.equal(plateInk("#e3101a"), "white")
  assert.equal(plateInk("#209743"), "white")
  assert.equal(plateInk("#f2f0eb"), "black")
})

test("a dark plate shows the logo drawn for a dark background first, a light plate the usual one", () => {
  assert.deepEqual(plateLook({ brandColor: "#202330", logoUrl: LIGHT, logoDarkUrl: DARK }).sources, [DARK, LIGHT])
  assert.deepEqual(plateLook({ brandColor: "#F5C400", logoUrl: LIGHT, logoDarkUrl: DARK }).sources, [LIGHT, DARK])
  assert.deepEqual(plateLook({ brandColor: "#202330", logoUrl: LIGHT, logoDarkUrl: LIGHT }).sources, [LIGHT])
})

test("a plate without a way of drawing its logo draws it in one ink", () => {
  const look = plateLook({ brandColor: "#E3101A", logoUrl: LIGHT })
  assert.equal(look.color, "#e3101a")
  assert.equal(look.logo, "SOLID")
})

test("a redrawn logo comes first and only an address of a picture counts", () => {
  const drawn = "https://img.athahub.com/assets/c/drawn.png"
  assert.equal(plateLook({ brandColor: "#e3101a", logoUrl: LIGHT, plateLogoUrl: drawn }).drawn, drawn)
  assert.equal(
    plateLook({ brandColor: "#e3101a", logoUrl: LIGHT, plateLogoUrl: "data:image/svg+xml;base64,AA" }).drawn.slice(
      0,
      10,
    ),
    "data:image",
  )
  assert.equal(plateLook({ brandColor: "#e3101a", logoUrl: LIGHT, plateLogoUrl: "javascript:alert(1)" }).drawn, null)
  assert.equal(plateLook({ brandColor: "#e3101a", logoUrl: LIGHT }).drawn, null)
})

test("a cut-out opens the plate's own colour and keeps the colour of the ink", () => {
  const values = cutoutMatrix("#e3101a").split(" ").map(Number)
  assert.equal(values.length, 20)
  const [r, g, b, , offset] = values.slice(15)
  const opacity = (rgb) => Math.min(1, Math.max(0, r * rgb[0] + g * rgb[1] + b * rgb[2] + offset))
  assert.equal(opacity(plateRgb("#e3101a")), 0)
  assert.equal(opacity([1, 1, 1]), 1)
  assert.equal(opacity([0, 0, 0]), 0)
})
