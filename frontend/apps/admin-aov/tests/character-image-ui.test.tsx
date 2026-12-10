import assert from "node:assert/strict"
import { test } from "node:test"
import * as React from "react"
import { act } from "react"
import { MemoryRouter } from "react-router"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fixtureContent, fixtureRevision } from "./fixtures/hero-workspace-data"
import type { Request } from "@/lib/api/publishing-api"
import type { CharacterImageGroup, SkinBadgeRecord } from "../src/features/media/api/character-image-api"
import { createWindow, flush, installWindow, waitFor } from "./fixtures/dom"

test("hero images keep missing main images, make an extra image the main one with the draft version and protect published bindings", async () => {
  const dom = createWindow("http://localhost/files?tab=heroes")
  Object.defineProperty(dom.window, "matchMedia", {
    value: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
  })
  let restoreGlobals = () => {}
  const saves: Record<string, unknown>[] = []
  const content = structuredClone(fixtureContent)
  content.MEDIA_BINDINGS = {
    bindings: { HEAD: "other-role" },
    images: { PORTRAIT: [{ assetId: "alt", label: "airi-portrait-2.png" }] },
    sources: [],
  }
  let published = false
  let relatedCalls = 0
  const group: CharacterImageGroup = {
    heroId: fixtureRevision.heroId,
    code: "airi",
    name: "Airi",
    actualLocale: "vi-VN",
    revision: { ...fixtureRevision, version: 5 },
    entries: [
      { ownerType: "HERO", skinKey: null, name: "Airi", assetId: null, label: null, main: true, rarityCode: null },
      {
        ownerType: "HERO",
        skinKey: null,
        name: "Airi",
        assetId: "alt",
        label: "airi-portrait-2.png",
        main: false,
        rarityCode: null,
      },
      {
        ownerType: "SKIN",
        skinKey: "default",
        name: "Mặc định",
        assetId: null,
        label: null,
        main: true,
        rarityCode: null,
      },
    ],
  }
  const badge: SkinBadgeRecord = {
    id: "badge",
    code: "ss",
    displayName: "SS",
    iconAssetId: null,
    kind: "UNKNOWN",
    version: 9,
    translations: [
      { locale: "vi-VN", displayName: "SS Việt Nam", iconAssetId: "vn-icon" },
      { locale: "en-US", displayName: "SS", iconAssetId: null },
    ],
    actualLocale: "en-US",
    fallbackApplied: false,
    skinCount: 1,
    groupId: null,
  }
  const request: Request = async <T,>(path: string, init?: RequestInit) => {
    if (path === "/admin/rulesets")
      return [{ id: fixtureRevision.rulesetId, code: "aov-standard", description: "" }] as T
    if (path.startsWith("/admin/hero-media?")) {
      // Each role answers on its own: the head is chosen, portrait and cover of hero and skin are not.
      const role = new URL(path, "http://fixture").searchParams.get("role")
      const entries =
        role === "PORTRAIT"
          ? group.entries
          : role === "HEAD"
            ? [{ ...group.entries[0]!, assetId: "other-role" }]
            : group.entries.filter((entry) => entry.main)
      return { items: [{ ...group, entries }], page: 0, size: 20, totalElements: 1 } as T
    }
    if (path === `/admin/heroes/${group.heroId}/revisions/${group.revision.id}`)
      return { revision: { ...group.revision, state: published ? "PUBLISHED" : "DRAFT" }, content } as T
    if (init?.method === "PUT") {
      saves.push(JSON.parse(String(init.body)))
      return group.revision as T
    }
    if (path.includes("/skin-badges/badge/skins?")) {
      relatedCalls++
      return {
        items: [
          {
            heroId: group.heroId,
            heroCode: "airi",
            heroName: "Airi",
            skinKey: "default",
            skinName: "Mặc định",
            revisionId: group.revision.id,
            artAssetId: null,
          },
        ],
        page: 0,
        size: 20,
        totalElements: 1,
      } as T
    }
    if (path.startsWith("/admin/skin-badges?")) return { items: [badge], page: 0, size: 20, totalElements: 1 } as T
    if (path.startsWith("/admin/skin-badge-groups?"))
      return {
        items: [
          {
            id: null,
            code: "__ungrouped",
            kind: null,
            version: 0,
            translations: [],
            displayName: null,
            actualLocale: null,
            fallbackApplied: true,
            badgeCount: 1,
            matchedByGroup: false,
          },
        ],
        page: 0,
        size: 20,
        totalElements: 1,
      } as T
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
    if (path.startsWith("/admin/media/assets/"))
      return Response.json({ id: path.split("/").at(-1), currentUrl: "/fixture.png", provenance: [] })
    throw new Error(`Unexpected fixture fetch: ${path}`)
  }
  restoreGlobals = installWindow(dom.window, {
    requestAnimationFrame: (cb: () => void) => setTimeout(cb, 0),
    cancelAnimationFrame: clearTimeout,
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
    fetch: fetcher,
  })
  const { verifySession, logout } = await import("../src/app/auth/session")
  const { HeroImagesPage } = await import("../src/features/media/pages/hero-images-page")
  const { BadgesPage } = await import("../src/features/media/pages/badges-page")
  const { SkinBadgeEditor } = await import("../src/features/media/components/badges/skin-badge-editor")
  const { createRoot } = await import("react-dom/client")
  const { TooltipProvider } = await import("@aov/ui/components/tooltip")
  const root = createRoot(dom.window.document.getElementById("root")!)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  const document = dom.window.document

  const click = async (button: Element | undefined | null) => {
    assert.ok(button)
    await act(async () => (button as HTMLElement).click())
  }
  const button = (label: string) =>
    Array.from(document.querySelectorAll("button")).find((element) => element.textContent?.includes(label))
  const render = async (element: React.ReactNode) =>
    act(async () =>
      root.render(
        <MemoryRouter>
          <QueryClientProvider client={client}>
            <TooltipProvider>{element}</TooltipProvider>
          </QueryClientProvider>
        </MemoryRouter>,
      ),
    )
  try {
    await verifySession()
    await render(<HeroImagesPage request={request} />)
    await waitFor(() => !!document.querySelector('[aria-label="Mở trang phục của Airi"]'))
    assert.equal(document.querySelectorAll('a[href^="/hero/"]').length, 0)
    assert.equal(document.querySelector('[aria-label="Mở trang tướng"]'), null)
    assert.match(document.body.textContent!, /Thiếu 4 ảnh/, "Portrait and cover of the hero and of its skin")
    assert.ok(document.querySelector('[aria-label="Portrait Airi · chưa có · 1 ảnh bổ sung"]'))
    assert.equal(document.querySelector('[aria-label="Trang phục của Airi"]'), null)
    await click(document.querySelector('[aria-label="Mở trang phục của Airi"]'))
    assert.match(document.querySelector('[aria-label="Trang phục của Airi"]')!.textContent!, /Mặc định/)
    await click(document.querySelector('[aria-label="Portrait Airi · chưa có · 1 ảnh bổ sung"]'))
    await waitFor(() => !!document.querySelector('[aria-label="Xem ảnh bổ sung airi-portrait-2.png"]'))
    assert.equal(button("Dùng ảnh này làm ảnh chính"), undefined, "The empty main image has nothing to promote")
    await click(document.querySelector('[aria-label="Xem ảnh bổ sung airi-portrait-2.png"]'))
    await waitFor(() => !!button("Dùng ảnh này làm ảnh chính"))
    assert.match(document.querySelector('[role="dialog"]')!.textContent!, /airi-portrait-2\.png/)
    assert.ok(document.querySelector('[role="dialog"] a[href="/files?asset=alt"]'))
    await click(button("Dùng ảnh này làm ảnh chính"))
    await waitFor(() => saves.length === 1)
    assert.equal(saves[0].expectedDraftVersion, 5)
    assert.deepEqual(saves[0].bindings, { HEAD: "other-role", PORTRAIT: "alt" })
    assert.deepEqual(saves[0].images, { PORTRAIT: [{ assetId: "alt", label: "airi-portrait-2.png" }] })
    published = true
    await waitFor(() => document.querySelector('[role="dialog"]') === null)
    await click(document.querySelector('[aria-label="Portrait Airi · chưa có · 1 ảnh bổ sung"]'))
    await waitFor(() => document.body.textContent?.includes("Bản đã xuất bản được giữ nguyên") ?? false)
    assert.equal(button("Dùng ảnh này làm ảnh chính"), undefined)
    assert.equal(button("Lưu vào bản nháp"), undefined)
    assert.ok(document.querySelector(`a[href="/hero/${group.heroId}?revision=${group.revision.id}&tab=media"]`))
    await render(<BadgesPage request={request} />)
    await waitFor(() => !!document.querySelector('[aria-label="Xem trang phục dùng nhãn ss"]'))
    assert.equal(relatedCalls, 0)
    await click(document.querySelector('[aria-label="Xem trang phục dùng nhãn ss"]'))
    await waitFor(() => relatedCalls === 1 && document.body.textContent?.includes("Mặc định") === true)
    assert.ok(document.querySelector('button[aria-label="Xem trang phục Mặc định"]'))
    assert.equal(
      document.querySelector(`a[href="/hero/${group.heroId}?revision=${group.revision.id}&tab=skins"]`),
      null,
    )
    await render(<SkinBadgeEditor badge={badge} locale="en-US" request={request} onClose={() => {}} />)
    await waitFor(() =>
      Array.from(document.querySelectorAll("label")).some((element) => element.textContent?.includes("Tên hiển thị")),
    )
    assert.equal(
      document.querySelectorAll('img[src="/fixture.png"]').length,
      0,
      "An exact translation with no icon must not borrow another locale's icon",
    )
    const input = Array.from(document.querySelectorAll("label"))
      .find((element) => element.textContent?.includes("Tên hiển thị"))!
      .querySelector("input")!
    await act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value")!.set!.call(input, "Limited")
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }))
    })
    await click(button("Lưu nhãn trang phục"))
    await waitFor(() => saves.length === 2)
    assert.equal(saves[1].expectedVersion, 9)
    assert.deepEqual(saves[1].translations, [
      badge.translations[0],
      { locale: "en-US", displayName: "Limited", iconAssetId: null },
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
