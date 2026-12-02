import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { createWindow, installWindow, waitFor } from "./fixtures/dom"

test("an image kept only by older published revisions is deleted from history only when the editor ticks it", async () => {
  const dom = createWindow("http://localhost/image-management")
  let counts = { current: 1, draft: 0, historical: 3 }
  const posts: { expectedVersion: number; reason: string; includeHistory?: boolean }[] = []
  const fetcher: typeof fetch = async (input, init) => {
    const path = new URL(String(input), "http://localhost").pathname
    if (path.endsWith("/auth/refresh")) return Response.json({ accessToken: "test", expiresIn: 3600 })
    if (path.endsWith("/auth/logout")) return new Response(null, { status: 204 })
    if (path === "/api/wiki/v1/admin/me")
      return Response.json({
        issuer: "fixture",
        subject: "editor",
        type: "HUMAN",
        capabilities: ["catalog:read", "media:write"],
      })
    if (path === "/api/community/v1/admin/me")
      return Response.json({ capabilities: ["tournament:read", "tournament:write"] })
    if (path.endsWith("/users/me")) return Response.json({ locale: "vi-VN" })
    if (path.endsWith("/deletion"))
      return Response.json({ code: "MEDIA_DELETION_NOT_FOUND", status: 404 }, { status: 404 })
    if (path.endsWith("/usages")) return Response.json({ counts })
    if (path.endsWith("/usage")) return Response.json({ references: 0 })
    if (path.endsWith("/delete")) {
      posts.push(JSON.parse(String(init?.body)))
      return Response.json({
        assetId: "old",
        state: "COMPLETE",
        expectedVersion: 4,
        objects: 1,
        publicUrls: 1,
        lastError: null,
        requestedAt: "2026-12-02T05:00:00Z",
        completedAt: "2026-12-02T05:00:01Z",
      })
    }
    throw new Error(`Unexpected request: ${path}`)
  }
  const restoreGlobals = installWindow(dom.window, { fetch: fetcher })
  const { verifySession, logout } = await import("../src/app/auth/session")
  const { ImageDeleteAction } = await import("../src/features/media/components/library/image-delete-action")
  const { createRoot } = await import("react-dom/client")
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  const root = createRoot(dom.window.document.getElementById("root")!)
  const document = dom.window.document
  const button = (text: string) =>
    [...document.querySelectorAll<HTMLButtonElement>("button")].find((item) => item.textContent?.trim() === text)!
  const checkbox = (text: string) =>
    [...document.querySelectorAll("label")].find((item) => item.textContent?.includes(text))!.querySelector("input")!
  let deleted = 0
  try {
    await verifySession()
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <ImageDeleteAction
            asset={{
              id: "old",
              semanticType: "HERO_HEAD",
              version: 4,
              state: "ACTIVE",
              currentUrl: "/old.png",
              currentVersionId: "v1",
            }}
            label="Ảnh trùng"
            versionCount={1}
            onBusyChange={() => {}}
            onDeleted={() => {
              deleted++
            }}
          />
        </QueryClientProvider>,
      ),
    )
    await waitFor(() => !!button("Xóa ảnh"))
    await act(async () => button("Xóa ảnh").click())
    await waitFor(() => document.body.textContent!.includes("Ảnh còn 1 liên kết đang dùng"))
    assert.equal(document.body.textContent!.includes("bản cũ đã đăng"), false)

    counts = { current: 0, draft: 0, historical: 3 }
    await act(async () => button("Kiểm tra lại").click())
    await waitFor(() => document.body.textContent!.includes("Ảnh chỉ còn trong 3 bản cũ đã đăng."))
    assert.equal(document.body.textContent!.includes("Ảnh không còn liên kết sử dụng."), false)
    await act(async () => {
      const textarea = document.querySelector("textarea")!
      Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, "value")!.set!.call(
        textarea,
        "Ảnh trùng",
      )
      textarea.dispatchEvent(new dom.window.Event("input", { bubbles: true }))
    })
    await act(async () => checkbox("Tôi hiểu ảnh sẽ bị xóa vĩnh viễn.").click())
    assert.equal(button("Xóa vĩnh viễn").disabled, true)
    await act(async () => checkbox("Xóa cả khỏi các bản cũ.").click())
    await waitFor(() => !button("Xóa vĩnh viễn").disabled)
    await act(async () => button("Xóa vĩnh viễn").click())
    await waitFor(() => deleted === 1)
    assert.deepEqual(posts, [{ expectedVersion: 4, reason: "Ảnh trùng", includeHistory: true }])
  } finally {
    await act(async () => root.unmount())
    await logout()
    client.clear()
    dom.window.close()
    restoreGlobals()
  }
})
