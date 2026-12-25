import assert from "node:assert/strict"
import { test } from "node:test"
import { sheetHistory } from "../src/lib/sheet-history.ts"
import { openTab } from "./fixtures/browser-history.mjs"

/** A tab on a page of the app, with the sheets' watch and the router made in that order, as in `main.tsx`. */
function openApp(url) {
  const tab = openTab(url)
  const sheets = sheetHistory(tab.window)
  const router = tab.makeRouter()
  return { tab, sheets, router }
}

/** A sheet that is told when the reader leaves its entry. */
function openSheet(sheets) {
  const sheet = { left: 0 }
  sheet.release = sheets.hold(() => (sheet.left += 1))
  return sheet
}

test("opening a sheet adds one entry with the page's address and state", () => {
  const { tab, sheets } = openApp("https://wiki.example.test/hero")
  openSheet(sheets)
  assert.deepEqual(tab.place, { at: 1, length: 2 })
  assert.equal(tab.location.href, "https://wiki.example.test/hero")
  assert.equal(tab.history.state.idx, 0)
})

test("Back closes the sheet and stays on the page without the router hearing it", async () => {
  const { tab, sheets, router } = openApp()
  const sheet = openSheet(sheets)
  tab.history.back()
  await tab.settled()
  assert.equal(sheet.left, 1)
  assert.equal(tab.place.at, 0)
  assert.equal(router.heard, 0)
})

test("a sheet that closes by itself takes its entry back out", async () => {
  const { tab, sheets, router } = openApp()
  const sheet = openSheet(sheets)
  sheet.release()
  await tab.settled()
  assert.deepEqual(tab.place, { at: 0, length: 2 })
  assert.equal(sheet.left, 0)
  assert.equal(router.heard, 0)
})

test("a step asked for as a sheet closes by itself starts from the page under it", async () => {
  const { tab, sheets, router } = openApp("https://wiki.example.test/hero")
  router.push("/skins")
  const sheet = openSheet(sheets)
  sheet.release()
  sheets.afterStep(() => tab.history.back())
  await tab.settled()
  assert.equal(tab.place.at, 0)
  assert.equal(router.url, "https://wiki.example.test/hero")
  sheets.afterStep(() => router.push("/items"))
  assert.equal(tab.location.href, "https://wiki.example.test/items")
})

test("a link followed from a sheet takes the place of its entry, so the next Back reaches the page under it", async () => {
  const { tab, sheets, router } = openApp("https://wiki.example.test/hero")
  const sheet = openSheet(sheets)
  router.push("/skins")
  assert.equal(sheet.left, 1)
  assert.deepEqual(tab.place, { at: 1, length: 2 })
  tab.history.back()
  await tab.settled()
  assert.equal(router.url, "https://wiki.example.test/hero")
})

test("what the router writes while a sheet is open stays on the page once Back closes the sheet", async () => {
  const { tab, sheets, router } = openApp("https://wiki.example.test/hero")
  openSheet(sheets)
  router.replace("/hero?role=mage")
  tab.history.back()
  await tab.settled()
  assert.equal(tab.location.href, "https://wiki.example.test/hero?role=mage")
  assert.equal(router.heard, 0)
})

test("what the router writes while a sheet is open stays on the page once the sheet closes by itself", async () => {
  const { tab, sheets, router } = openApp("https://wiki.example.test/hero")
  const sheet = openSheet(sheets)
  router.replace("/hero?sort=name")
  sheet.release()
  await tab.settled()
  assert.equal(tab.place.at, 0)
  assert.equal(tab.location.href, "https://wiki.example.test/hero?sort=name")
})

test("a link followed while a closed sheet's entry is on its way out is not undone", async () => {
  const { tab, sheets, router } = openApp("https://wiki.example.test/hero")
  const sheet = openSheet(sheets)
  sheet.release()
  router.push("/skins")
  await tab.settled()
  assert.equal(tab.location.href, "https://wiki.example.test/skins")
  assert.deepEqual(tab.place, { at: 1, length: 2 })
  assert.equal(router.heard, 0)
})

test("Forward to the entry of a sheet closed by Back leaves the reader on the page", async () => {
  const { tab, sheets, router } = openApp()
  openSheet(sheets)
  tab.history.back()
  await tab.settled()
  tab.history.forward()
  await tab.settled()
  assert.equal(tab.place.at, 0)
  assert.equal(router.heard, 0)
})

test("Back steps past the entry of a sheet left from before a reload, in one step the router hears", async () => {
  const tab = openTab("https://wiki.example.test/hero", { usr: null, key: "k0", idx: 0 })
  tab.history.pushState({ usr: null, key: "k0", idx: 0, aovSheets: ["gone"] }, "")
  tab.history.pushState({ usr: null, key: "k1", idx: 1 }, "", "/skins")
  sheetHistory(tab.window)
  const router = tab.makeRouter()
  tab.history.back()
  await tab.settled()
  assert.equal(tab.place.at, 0)
  assert.equal(router.url, "https://wiki.example.test/hero")
  assert.equal(router.heard, 1)
})

test("a page opened anew over a sheet's entry no longer carries the sheet", () => {
  const tab = openTab("https://wiki.example.test/hero", { usr: null, key: "k0", idx: 0, aovSheets: ["gone"] })
  sheetHistory(tab.window)
  assert.equal(tab.history.state.aovSheets, undefined)
  assert.equal(tab.history.state.key, "k0")
})

test("a step further back than the page under a sheet closes it, and the router hears the step", async () => {
  const { tab, sheets, router } = openApp("https://wiki.example.test/hero")
  router.push("/skins")
  const sheet = openSheet(sheets)
  tab.history.go(-2)
  await tab.settled()
  assert.equal(sheet.left, 1)
  assert.equal(router.url, "https://wiki.example.test/hero")
  assert.equal(router.heard, 1)
})

test("Back closes the sheet opened over another sheet first", async () => {
  const { tab, sheets } = openApp()
  const outer = openSheet(sheets)
  const inner = openSheet(sheets)
  tab.history.back()
  await tab.settled()
  assert.deepEqual([outer.left, inner.left], [0, 1])
  assert.equal(tab.place.at, 1)
})
