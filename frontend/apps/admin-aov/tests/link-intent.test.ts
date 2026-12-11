import assert from "node:assert/strict"
import { test } from "node:test"
import { createWindow, installWindow } from "./fixtures/dom"

const PAGE = `
  <a id="inside" href="/admin/competitions/7"><span id="label">Open</span></a>
  <a id="root" href="/admin">Home</a>
  <a id="other-app" href="/stream/teams/1">Stream</a>
  <a id="other-site" href="https://example.com/admin/x">Elsewhere</a>
  <a id="new-tab" href="/admin/teams" target="_blank">New tab</a>
  <button id="button">Not a link</button>
`

async function withPage(run: (page: { at: (id: string) => Element }) => Promise<void>) {
  const dom = createWindow("http://localhost/admin/", PAGE)
  const restore = installWindow(dom.window, { location: dom.window.location })
  try {
    await run({ at: (id) => dom.window.document.getElementById(id)! })
  } finally {
    restore()
    dom.window.close()
  }
}

test("a link inside the app gives its address under the base, from any element inside the link", async () => {
  await withPage(async ({ at }) => {
    const { linkAddress } = await import("@aov/ui/lib/link-intent")
    assert.equal(linkAddress(at("label"), "/admin"), "/competitions/7")
    assert.equal(linkAddress(at("root"), "/admin"), "/")
  })
})

test("a link that leaves the app, opens a new tab or is not a link gives no address", async () => {
  await withPage(async ({ at }) => {
    const { linkAddress } = await import("@aov/ui/lib/link-intent")
    for (const id of ["other-app", "other-site", "new-tab", "button"]) assert.equal(linkAddress(at(id), "/admin"), null)
  })
})

test("the pointer, a finger and the focus on a link are told with how they came, until the watch stops", async () => {
  await withPage(async ({ at }) => {
    const { watchLinkIntent } = await import("@aov/ui/lib/link-intent")
    const told: string[] = []
    let left = 0
    const stop = watchLinkIntent(
      "/admin",
      (address, how) => told.push(`${how} ${address}`),
      () => left++,
    )
    const link = at("label")
    link.dispatchEvent(new Event("pointerover", { bubbles: true }))
    link.dispatchEvent(new Event("pointerout", { bubbles: true }))
    link.dispatchEvent(new Event("touchstart", { bubbles: true }))
    link.dispatchEvent(new Event("focusin", { bubbles: true }))
    at("other-app").dispatchEvent(new Event("pointerover", { bubbles: true }))
    stop()
    link.dispatchEvent(new Event("pointerover", { bubbles: true }))
    assert.deepEqual(told, ["point /competitions/7", "touch /competitions/7", "focus /competitions/7"])
    assert.equal(left, 1)
  })
})
