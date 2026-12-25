import assert from "node:assert/strict"
import { before, beforeEach, test } from "node:test"
import { button, click, render, waitFor, withDom } from "./fixtures/dom"
import { fakeBackend, json } from "./fixtures/network"
import { sessionRoutes, signIn } from "./fixtures/session"

let assetIds: string[]

const backend = fakeBackend(sessionRoutes({ capabilities: ["catalog:read", "item:publish"] }), (request) => {
  const path = "/admin/items/item-1/old-icons"
  if (request.pathname === path) return json({ assetIds })
  if (request.method === "DELETE" && request.pathname.startsWith(`${path}/`)) {
    assetIds = assetIds.filter((id) => !request.pathname.endsWith(id))
    return json({ assetIds })
  }
  return undefined
})
withDom({ url: "http://localhost/warehouse", globals: () => ({ fetch: backend.fetch }) })

before(signIn)
beforeEach(() => {
  backend.requests.length = 0
})

const removals = () => document.querySelectorAll('button[aria-label^="Bỏ hình cũ"]')

test("the old pictures of an item are taken off one at a time, with no draft", async () => {
  assetIds = ["old-a", "old-b"]
  const { ItemOldIcons } = await import("../src/features/warehouse/components/items/item-old-icons")
  await render(<ItemOldIcons id="item-1" />)
  await waitFor(() => removals().length === 2)

  await click(button("Bỏ hình cũ 1"))
  await waitFor(() => removals().length === 1)
  assert.deepEqual(
    backend.requests.filter(({ method }) => method === "DELETE").map(({ pathname }) => pathname),
    ["/admin/items/item-1/old-icons/old-a"],
  )
})

test("an item without one says so and offers to add it", async () => {
  assetIds = []
  const { ItemOldIcons } = await import("../src/features/warehouse/components/items/item-old-icons")
  const view = await render(<ItemOldIcons id="item-1" />)
  await waitFor(() => /Chưa có hình nào/.test(view.container.textContent ?? ""))
  assert.ok(button("Thêm hình cũ"))
})
