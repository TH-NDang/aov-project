import assert from "node:assert/strict"
import test from "node:test"
import { bringContentTop, contentAfter, scrollBoxOf } from "../src/lib/content-top.ts"

/**
 * A page laid out by hand: each box has a place in its scroll box (`y`) and a height; on screen it stands at its scroll
 * box's top plus `y` minus how far that box is scrolled, or at the bar's top while a pinned bar is stuck.
 */
function layout({ viewport = 900 } = {}) {
  const styles = new Map()
  const document = { defaultView: { getComputedStyle: (element) => styles.get(element) } }
  const make = ({ parent = null, y = 0, height = 100, style = {}, scroll = null, pinned = null } = {}) => {
    const element = {
      ownerDocument: document,
      parentElement: parent,
      nextElementSibling: null,
      y,
      height,
      scrollTop: 0,
      clientTop: 0,
      scrollHeight: scroll?.height ?? height,
      clientHeight: scroll?.client ?? height,
      getClientRects: () => (element.height ? [{}] : []),
      getBoundingClientRect() {
        if (!parent) return { top: 0, bottom: viewport }
        const top = parent.getBoundingClientRect().top + element.y - parent.scrollTop
        const stuck = pinned === null ? top : Math.max(top, parent.getBoundingClientRect().top + pinned)
        return { top: stuck, bottom: stuck + element.height }
      },
      scrollTo({ top }) {
        element.scrollTop = Math.min(Math.max(0, top), element.scrollHeight - element.clientHeight)
      },
    }
    styles.set(element, {
      overflowY: "visible",
      position: pinned === null ? "static" : "sticky",
      scrollMarginTop: "0px",
      ...style,
    })
    return element
  }
  const page = make({ height: viewport, scroll: { height: 6000, client: viewport } })
  const body = make({ parent: page, height: 6000 })
  Object.assign(document, { scrollingElement: page, documentElement: page, body })
  return { page, body, make }
}

test("content the reader scrolled past opens at the top of its scroll box", () => {
  const { body, make } = layout()
  const box = make({
    parent: body,
    y: 48,
    height: 852,
    style: { overflowY: "auto" },
    scroll: { height: 4000, client: 852 },
  })
  const content = make({ parent: box, y: 300, height: 3000 })
  box.scrollTop = 1800
  bringContentTop(content)
  assert.equal(box.scrollTop, 300)
  assert.equal(content.getBoundingClientRect().top, box.getBoundingClientRect().top)
})

test("content whose start is still on screen stays where it is", () => {
  const { body, make } = layout()
  const box = make({
    parent: body,
    y: 48,
    height: 852,
    style: { overflowY: "auto" },
    scroll: { height: 4000, client: 852 },
  })
  const content = make({ parent: box, y: 300, height: 3000 })
  box.scrollTop = 120
  bringContentTop(content)
  assert.equal(box.scrollTop, 120)
})

test("content under a pinned bar opens just below the bar", () => {
  const { page, body, make } = layout()
  const bar = make({ parent: page, y: 400, height: 56, pinned: 64 })
  const content = make({ parent: page, y: 456, height: 3000 })
  bar.nextElementSibling = content
  page.scrollTop = 2500
  bringContentTop(contentAfter(bar), bar)
  assert.equal(content.getBoundingClientRect().top, bar.getBoundingClientRect().bottom)
  assert.equal(page.scrollTop, 456 - 120)
  assert.equal(body.scrollTop, 0)
})

test("a bar that is not pinned does not hold the content below it", () => {
  const { page, make } = layout()
  const bar = make({ parent: page, y: 400, height: 56 })
  const content = make({ parent: page, y: 456, height: 3000 })
  page.scrollTop = 2500
  bringContentTop(content, bar)
  assert.equal(page.scrollTop, 456)
})

test("the page leaves room for the header named by the content's scroll margin", () => {
  const { page, make } = layout()
  const content = make({ parent: page, y: 700, height: 3000, style: { scrollMarginTop: "76px" } })
  page.scrollTop = 2000
  bringContentTop(content)
  assert.equal(content.getBoundingClientRect().top, 76)
})

test("a panel that scrolls by itself goes back to its own top", () => {
  const { page, make } = layout()
  const panel = make({
    parent: page,
    y: 0,
    height: 800,
    style: { overflowY: "auto" },
    scroll: { height: 3000, client: 800 },
  })
  panel.scrollTop = 1400
  bringContentTop(panel)
  assert.equal(panel.scrollTop, 0)
  assert.equal(page.scrollTop, 0)
})

test("a box that only scrolls sideways is not the one that scrolls the content", () => {
  const { page, make } = layout()
  const rail = make({ parent: page, y: 100, height: 400, style: { overflowY: "auto" } })
  const content = make({ parent: rail, y: 0, height: 400 })
  assert.equal(scrollBoxOf(content), page)
})

test("the content after a bar skips what draws no box", () => {
  const { page, make } = layout()
  const bar = make({ parent: page, y: 0, height: 40 })
  const hidden = make({ parent: page, y: 40, height: 0 })
  const content = make({ parent: page, y: 40, height: 400 })
  bar.nextElementSibling = hidden
  hidden.nextElementSibling = content
  assert.equal(contentAfter(bar), content)
})
