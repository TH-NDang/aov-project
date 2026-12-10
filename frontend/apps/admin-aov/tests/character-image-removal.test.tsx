import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import { MemoryRouter } from "react-router"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fixtureContent, fixtureRevision } from "./fixtures/hero-workspace-data"
import type { Request } from "@/lib/api/publishing-api"
import type { CharacterImageEntry, CharacterImageGroup } from "../src/features/media/api/character-image-api"
import type { Preview } from "@/lib/hero-types"
import { createWindow, flush, installWindow, waitFor } from "./fixtures/dom"

function removalFixture(): Preview {
  const content = structuredClone(fixtureContent)
  content.MEDIA_BINDINGS = {
    bindings: { HEAD: "hero-head", PORTRAIT: "hero-portrait", SPLASH: "hero-cover" },
    images: {},
    sources: [],
  }
  content.SKINS = {
    skins: [
      {
        skinKey: "skin-a",
        displayOrder: 1,
        headAssetId: null,
        portraitAssetId: "skin-portrait",
        artAssetId: "skin-cover",
        rarityCode: null,
        images: {
          PORTRAIT: [
            { assetId: "skin-portrait", label: "skin-portrait-1.png" },
            { assetId: "skin-copy", label: "skin-portrait-copy.png" },
          ],
        },
        translations: [{ locale: "vi-VN", name: "Trang phục A", description: null, acquisitionNote: null }],
      },
    ],
    sources: [],
  }
  return { revision: { ...fixtureRevision, version: 4 }, content }
}

test("an alternate image can be taken off the draft after a question, a main image cannot", async () => {
  const dom = createWindow("http://localhost/files?tab=heroes")
  Object.defineProperty(dom.window, "matchMedia", {
    value: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
  })
  const preview = removalFixture()
  let closed = 0
  const writes: { path: string; method?: string; body: Record<string, unknown> }[] = []
  const request: Request = async <T,>(path: string, init?: RequestInit) => {
    if (path === `/admin/heroes/${fixtureRevision.heroId}/revisions/${fixtureRevision.id}`) return preview as T
    if (init?.method === "POST" || init?.method === "PUT") {
      writes.push({ path, method: init.method, body: JSON.parse(String(init.body)) })
      return { ...preview.revision, version: 5 } as T
    }
    throw new Error(`Unexpected fixture request: ${path}`)
  }
  const fetcher: typeof fetch = async (input) => {
    const path = new URL(String(input), "http://localhost").pathname.replace("/api/wiki/v1", "")
    if (path === "/auth/refresh") return Response.json({ accessToken: "test", expiresIn: 3600 })
    if (path === "/auth/logout") return new Response(null, { status: 204 })
    if (path === "/admin/me")
      return Response.json({
        issuer: "fixture",
        subject: "editor",
        type: "HUMAN",
        displayName: "Editor",
        capabilities: ["hero:write"],
      })
    if (path === "/users/me") return Response.json({ locale: "vi-VN" })
    if (path.startsWith("/admin/media/assets/")) {
      const id = path.split("/").at(-1)
      return Response.json({ id, currentVersionId: "v1", versions: [{ id: "v1", url: `/${id}.webp` }], provenance: [] })
    }
    throw new Error(`Unexpected fixture fetch: ${path}`)
  }
  const restoreGlobals = installWindow(dom.window, {
    requestAnimationFrame: (callback: () => void) => setTimeout(callback, 0),
    cancelAnimationFrame: clearTimeout,
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
    fetch: fetcher,
  })
  const { verifySession, logout } = await import("../src/app/auth/session")
  const { ConfirmDialogHost } = await import("../src/components/confirm-dialog")
  const { CharacterImageDetail } = await import("../src/features/media/components/characters/character-image-detail")
  const { createRoot } = await import("react-dom/client")
  const root = createRoot(dom.window.document.getElementById("root")!)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  const document = dom.window.document
  const button = (label: string) =>
    Array.from(document.querySelectorAll("button")).find((element) => element.textContent?.includes(label))
  const click = async (element: Element | undefined | null) => {
    assert.ok(element)
    await act(async () => (element as HTMLElement).click())
  }
  const currentImage = () => document.querySelector('[aria-label="Ảnh đang xem"] img')?.getAttribute("src")
  const group = (entry: CharacterImageEntry): CharacterImageGroup => ({
    heroId: fixtureRevision.heroId,
    code: "airi",
    name: "Airi",
    actualLocale: "vi-VN",
    revision: preview.revision,
    entries: [entry],
  })
  const render = async (entry: CharacterImageEntry) =>
    act(async () =>
      root.render(
        <MemoryRouter>
          <QueryClientProvider client={client}>
            <CharacterImageDetail
              selected={{ group: group(entry), entry }}
              role="PORTRAIT"
              request={request}
              onClose={() => {
                closed++
              }}
            />
          </QueryClientProvider>
          <ConfirmDialogHost />
        </MemoryRouter>,
      ),
    )
  const skinEntry = (assetId: string, main: boolean): CharacterImageEntry => ({
    ownerType: "SKIN",
    skinKey: "skin-a",
    name: "Trang phục A",
    assetId,
    label: null,
    main,
    rarityCode: null,
  })
  try {
    await verifySession()
    await render(skinEntry("skin-portrait", true))
    await waitFor(() => currentImage() === "/skin-portrait.webp" && !!button("Lưu vào bản nháp"))
    assert.equal(button("Gỡ ảnh này"), undefined, "A main image is replaced, never removed")

    await render(skinEntry("skin-copy", false))
    // The draft is read again when another image opens, and the button waits for that read.
    const removable = () => button("Gỡ ảnh này")?.disabled === false
    await waitFor(() => currentImage() === "/skin-copy.webp" && removable())
    const question = () => document.querySelector('[role="alertdialog"]')
    await click(button("Gỡ ảnh này"))
    await waitFor(() => question() !== null)
    await click(Array.from(question()!.querySelectorAll("button")).find((element) => element.textContent === "Hủy"))
    await waitFor(() => question() === null)
    assert.equal(writes.length, 0, "Cancelling the question removes nothing")

    await waitFor(removable)
    await click(button("Gỡ ảnh này"))
    await waitFor(() => question() !== null)
    await click(Array.from(question()!.querySelectorAll("button")).find((element) => element.textContent === "Gỡ ảnh"))
    await waitFor(() => closed === 1)
    assert.deepEqual(writes, [
      {
        path: `/admin/heroes/${fixtureRevision.heroId}/drafts/${fixtureRevision.id}/image-removals`,
        method: "POST",
        body: {
          expectedDraftVersion: 4,
          images: [{ skinKey: "skin-a", role: "PORTRAIT", assetId: "skin-copy" }],
          changeNote: "Remove PORTRAIT image option",
        },
      },
    ])
  } finally {
    await act(async () => root.unmount())
    client.clear()
    await logout()
    await flush()
    dom.window.close()
    restoreGlobals()
  }
})
