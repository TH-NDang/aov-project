import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import type { EntityReference } from "@aov/ui/lib/entity-rich-text"
import type { ReferencePeekSettings } from "@aov/ui/components/reference-peek"
import { answerMediaQueries, flush, inDom, QuietResizeObserver, render, waitFor } from "./fixtures/dom"

const hero: EntityReference = {
  id: "hero-1",
  kind: "hero",
  translations: [{ locale: "vi-VN", name: "Lữ Bố", aliases: [], description: "Chiến binh đường Caesar." }],
  destinations: { wiki: "/vi/tuong/lu-bo" },
}
const term: EntityReference = {
  id: "choang",
  kind: "term",
  translations: [{ locale: "vi-VN", name: "Choáng", aliases: [], description: "Không thể di chuyển hay dùng chiêu." }],
  destinations: { wiki: "/vi/thuat-ngu/choang" },
  display: { underline: true },
}

const globals = () => ({
  requestAnimationFrame: (callback: FrameRequestCallback) => setTimeout(() => callback(0), 0),
  cancelAnimationFrame: clearTimeout,
  ResizeObserver: QuietResizeObserver,
})

async function wikiText(text: string, settings: Omit<ReferencePeekSettings, "children"> = {}, about?: string[]) {
  const { EntityRichText } = await import("@aov/ui/components/entity-rich-text")
  const { ReferencePeekProvider } = await import("@aov/ui/components/reference-peek")
  await render(
    <ReferencePeekProvider {...settings}>
      <p>
        <EntityRichText text={text} entities={[hero, term]} locale="vi-VN" context="wiki" about={about} />
      </p>
    </ReferencePeekProvider>,
  )
}

/** A press of a mouse or a finger on `target`, then its click, the way a browser sends them. */
async function press(target: Element, pointerType: "mouse" | "touch", init: MouseEventInit = {}) {
  const window = target.ownerDocument.defaultView!
  const down = new window.PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerType, ...init })
  const click = new window.MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, button: 0, ...init })
  await act(async () => {
    target.dispatchEvent(down)
    target.dispatchEvent(click)
  })
  await flush()
  return click
}

const card = () => document.querySelector('[role="dialog"]')

test("a click on a name in a Wiki text opens its page through the app, and a modified click stays the browser's", async () => {
  await inDom({ globals }, async () => {
    const followed: string[] = []
    await wikiText("Lữ Bố gây Choáng.", { follow: (href) => followed.push(href) })
    const name = document.querySelector<HTMLAnchorElement>('a[aria-label="Tướng: Lữ Bố"]')!
    assert.equal(name.getAttribute("href"), "/vi/tuong/lu-bo")

    const opened = await press(name, "mouse")
    assert.deepEqual(followed, ["/vi/tuong/lu-bo"])
    assert.ok(opened.defaultPrevented, "the app opens the page, not the browser")
    assert.equal(card(), null)

    const newTab = await press(name, "mouse", { ctrlKey: true })
    assert.deepEqual(followed, ["/vi/tuong/lu-bo"])
    assert.equal(newTab.defaultPrevented, false)
  })
})

test("a finger on a name opens its card first, and the next tap on the name opens its page", async () => {
  await inDom({ globals }, async () => {
    const followed: string[] = []
    await wikiText("Lữ Bố gây Choáng.", { follow: (href) => followed.push(href), phone: "beside" })
    const name = document.querySelector<HTMLAnchorElement>('a[aria-label="Thuật ngữ: Choáng"]')!

    await press(name, "touch")
    assert.deepEqual(followed, [])
    assert.match(card()?.textContent ?? "", /Không thể di chuyển hay dùng chiêu\./)
    assert.ok(card()?.querySelector('[aria-label="Đóng thông tin Choáng"]'), "a card opened by a finger can be closed")

    await press(name, "touch")
    assert.deepEqual(followed, ["/vi/thuat-ngu/choang"])
    await waitFor(() => !card(), "the card goes once its page opens")
  })
})

test("on a phone a tapped name shows its card in a sheet from the bottom when the app asks for it", async () => {
  await inDom({ globals }, async ({ window }) => {
    answerMediaQueries(window, (query) => query.includes("max-width: 899.98px"))
    await wikiText("Lữ Bố gây Choáng.", { phone: "sheet" })
    await press(document.querySelector('a[aria-label="Thuật ngữ: Choáng"]')!, "touch")
    const sheet = await waitFor(() => document.querySelector(".aov-peek-sheet"), "the card rises in a sheet")
    assert.match(sheet.textContent ?? "", /Không thể di chuyển hay dùng chiêu\./)
    assert.equal(sheet.querySelector('[aria-label="Đóng thông tin Choáng"]'), null, "a sheet closes by a tap above it")
    assert.equal(document.querySelector(".aov-peek"), null, "no card floats beside the name meanwhile")
  })
})

test("the page's own subject named in its text stays a word", async () => {
  await inDom({ globals }, async () => {
    await wikiText("Lữ Bố gây Choáng.", {}, ["hero:hero-1"])
    assert.equal(document.querySelector('[aria-label="Tướng: Lữ Bố"]'), null)
    assert.ok(document.querySelector('a[aria-label="Thuật ngữ: Choáng"]'))
    assert.match(document.body.textContent ?? "", /Lữ Bố gây Choáng\./)
  })
})
