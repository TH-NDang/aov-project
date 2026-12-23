import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { runInNewContext } from "node:vm"

const script = await readFile(new URL("../public/theme-init.js", import.meta.url), "utf8")

/** Runs the script the way index.html does, before anything is painted, and returns what it did to the page. */
function firstPaint(stored: Record<string, string>, systemDark: boolean) {
  const dataset: { theme?: string } = {}
  const marks: string[] = []
  runInNewContext(script, {
    localStorage: { getItem: (key: string) => stored[key] ?? null },
    matchMedia: () => ({ matches: systemDark }),
    document: {
      documentElement: { dataset },
      createElement: () => ({}),
      head: { append: (mark: { name: string }) => marks.push(mark.name) },
    },
  })
  return { theme: dataset.theme, marks }
}

test("a stored theme shows from the first paint", () => {
  assert.equal(firstPaint({ "aov-stream-theme": "light" }, true).theme, "light")
})

test("a dark page keeps Dark Reader off, whether the theme was stored or comes from the system", () => {
  assert.deepEqual(firstPaint({ "aov-stream-theme": "dark" }, false).marks, ["darkreader-lock"])
  assert.deepEqual(firstPaint({}, true).marks, ["darkreader-lock"])
})

test("a light page keeps Dark Reader off only once its theme was chosen here", () => {
  assert.deepEqual(firstPaint({ "aov-stream-theme": "light" }, true).marks, [])
  assert.deepEqual(firstPaint({ "aov-stream-theme": "light", "aov-stream-theme-settled": "1" }, true).marks, [
    "darkreader-lock",
  ])
})
