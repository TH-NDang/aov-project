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

/** What the extension writes on a page once it recolours it. */
async function darkReaderPaints(scheme: "dark" | "dimmed") {
  await act(async () => {
    root().dataset.darkreaderMode = "dynamic"
    root().dataset.darkreaderScheme = scheme
  })
}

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
  delete root().dataset.darkreaderMode
  delete root().dataset.darkreaderScheme
  dom.document.querySelector('meta[name="darkreader-lock"]')?.remove()
})

test("a light page that Dark Reader darkens shows Admin's own dark theme and keeps the extension off", async () => {
  await page()
  assert.equal(root().classList.contains("dark"), false)

  await darkReaderPaints("dark")

  assert.equal(root().classList.contains("dark"), true)
  assert.equal(marks(dom.document), 1)
  assert.equal(localStorage.getItem("aov-admin-theme"), "dark")
})

test("a page darkened before Admin starts is handed over too", async () => {
  await darkReaderPaints("dark")
  await page()

  assert.equal(root().classList.contains("dark"), true)
  assert.equal(marks(dom.document), 1)
})

test("Dark Reader that only dims a light page keeps the page light", async () => {
  await page()
  await darkReaderPaints("dimmed")

  assert.equal(root().classList.contains("dark"), false)
  assert.equal(marks(dom.document), 0)
})

test("a light theme chosen after the handover stays light", async () => {
  await page()
  await darkReaderPaints("dark")
  await act(async () => dom.document.querySelector("button")!.click())

  assert.equal(root().classList.contains("dark"), false)
  assert.equal(marks(dom.document), 1)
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
