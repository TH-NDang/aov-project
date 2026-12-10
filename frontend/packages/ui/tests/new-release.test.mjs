import assert from "node:assert/strict"
import { test } from "node:test"
import { isGoneFile, noteRelease } from "../src/lib/new-release.ts"

test("a module that could not be fetched is a gone file in every browser", () => {
  const address = "https://example.com/admin/assets/game-configuration-page-nVitLw-r.js"
  assert.equal(isGoneFile(new TypeError(`Failed to fetch dynamically imported module: ${address}`)), true)
  assert.equal(isGoneFile(new TypeError(`error loading dynamically imported module: ${address}`)), true)
  assert.equal(isGoneFile(new TypeError("Importing a module script failed.")), true)
})

test("a sheet Vite could not load with a module is a gone file", () => {
  assert.equal(isGoneFile(new Error("Unable to preload CSS for /admin/assets/match-page-CDunxygf.css")), true)
})

test("other errors are not gone files", () => {
  assert.equal(isGoneFile(new Error("Request failed with status 500")), false)
  assert.equal(isGoneFile(new TypeError("Cannot read properties of undefined (reading 'name')")), false)
  assert.equal(isGoneFile(undefined), false)
  assert.equal(isGoneFile({ message: "Failed to fetch dynamically imported module" }), false)
})

test("a tab loads the page anew once for a release", () => {
  const kept = noteRelease(null, "one.js")
  assert.ok(kept)
  assert.equal(noteRelease(kept, "one.js"), null)
})

test("a tab that comes from one release to another and back does not go round", () => {
  const first = noteRelease(null, "one.js")
  const second = noteRelease(first, "two.js")
  assert.ok(second)
  assert.equal(noteRelease(second, "one.js"), null)
  assert.equal(noteRelease(second, "two.js"), null)
})

test("what another version of the app kept is passed over", () => {
  for (const kept of ["", "not json", "null", "{}", "7", '"one.js"']) assert.ok(noteRelease(kept, "one.js"))
})
