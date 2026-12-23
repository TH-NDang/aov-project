import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { beforeEach, test } from "node:test"
import { act } from "react"
import { createScriptWindow, render, withDom } from "./fixtures/dom"

const dom = withDom({
  url: "http://localhost/admin/",
  globals: (window) => {
    const matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
    Object.assign(window, { matchMedia })
    return { matchMedia }
  },
})
const { ThemeProvider, useTheme } = await import("../src/app/theme")

const root = () => dom.document.documentElement
const marks = (document: Document) => document.querySelectorAll('meta[name="darkreader-lock"]').length

/** Paints the words of the page in `color` from a sheet that sits outside the app, the way an extension does. */
function paintWords(color: string) {
  const sheet = dom.document.createElement("style")
  sheet.className = "extension"
  sheet.textContent = `body { color: ${color} !important }`
  dom.document.head.append(sheet)
}
const LIGHT = "rgb(232, 230, 227)"
const DARK = "rgb(20, 24, 31)"

function Choice() {
  const { theme, setTheme } = useTheme()
  return <button onClick={() => setTheme("light")}>{theme}</button>
}

const page = () =>
  render(
    <ThemeProvider>
      <Choice />
    </ThemeProvider>,
  )

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem("aov-admin-theme", "light")
  for (const node of dom.document.querySelectorAll('.extension, meta[name="darkreader-lock"]')) node.remove()
})

test("a light page darkened from outside shows Admin's own dark theme and closes the page to Dark Reader", async () => {
  await page()
  assert.equal(root().classList.contains("dark"), false)

  await act(async () => paintWords(LIGHT))

  assert.equal(root().classList.contains("dark"), true)
  assert.equal(marks(dom.document), 1)
  assert.equal(localStorage.getItem("aov-admin-theme"), "dark")
})

test("a page darkened before Admin starts is handed over too", async () => {
  paintWords(LIGHT)
  await page()

  assert.equal(root().classList.contains("dark"), true)
})

test("a sheet the page is not told about is noticed when the reader comes back to it", async () => {
  paintWords(DARK)
  await page()
  await act(async () => {
    const sheet = dom.document.querySelector<HTMLStyleElement>(".extension")!.sheet!
    sheet.insertRule(`body { color: ${LIGHT} !important }`, 1)
  })
  assert.equal(root().classList.contains("dark"), false)

  await act(async () => void dom.window.dispatchEvent(new dom.window.Event("focus")))

  assert.equal(root().classList.contains("dark"), true)
})

test("an extension that keeps the words dark leaves the page light", async () => {
  await page()
  await act(async () => paintWords(DARK))

  assert.equal(root().classList.contains("dark"), false)
  assert.equal(marks(dom.document), 0)
})

test("a light theme chosen after the handover stays light", async () => {
  await page()
  await act(async () => paintWords(LIGHT))
  await act(async () => dom.document.querySelector("button")!.click())
  await act(async () => void dom.window.dispatchEvent(new dom.window.Event("focus")))

  assert.equal(root().classList.contains("dark"), false)
  assert.equal(localStorage.getItem("aov-admin-theme"), "light")
})

for (const [visit, stored, systemDark, marked] of [
  ["a dark page", { "aov-admin-theme": "dark" }, false, 1],
  ["a page dark by the system", {}, true, 1],
  [
    "a light page whose theme was chosen here",
    { "aov-admin-theme": "light", "aov-admin-theme-settled": "1" },
    false,
    1,
  ],
  ["any other light page", { "aov-admin-theme": "light" }, false, 0],
] as const)
  test(`before the first paint, ${visit} is ${marked ? "closed" : "open"} to Dark Reader`, async () => {
    const { window } = createScriptWindow("http://localhost/admin/", "<head></head>")
    for (const [key, value] of Object.entries(stored)) window.localStorage.setItem(key, value)
    Object.assign(window, { matchMedia: () => ({ matches: systemDark }) })

    window.eval(await readFile(new URL("../public/theme-init.js", import.meta.url), "utf8"))

    assert.equal(marks(window.document), marked)
  })
