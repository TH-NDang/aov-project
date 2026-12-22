import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { HERO_TRAITS } from "../src/lib/hero-traits.ts"

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8")
const source = read("../src/components/hero-trait-icons.tsx")
const marks = new Map(
  [...source.matchAll(/^ {2}([A-Z_]+): (.+),$/gm)]
    .filter(([, code]) => HERO_TRAITS.some((trait) => trait.code === code))
    .map(([, code, mark]) => [code, mark]),
)

test("every trait has a mark of its own", () => {
  assert.deepEqual(
    HERO_TRAITS.filter((trait) => !marks.has(trait.code)).map((trait) => trait.code),
    [],
  )
  assert.equal(new Set(marks.values()).size, HERO_TRAITS.length)
})

test("every drawn mark is in the sprite, and the sprite holds nothing else", () => {
  const drawn = [...marks.values()].flatMap((mark) => /^drawn\("(.+)"\)$/.exec(mark)?.[1] ?? [])
  const symbols = [...read("../src/assets/trait-art.svg").matchAll(/<symbol id="([^"]+)"/g)].map(([, id]) => id)
  assert.deepEqual(symbols.sort(), drawn.sort())
})
