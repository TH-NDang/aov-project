import { setFetch } from "./fixtures/dispatch-fetch"
import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import { MemoryRouter } from "react-router"
import { createHeroFixture } from "./fixtures/hero-workspace-data"
import {
  answerMediaQueries,
  button,
  click,
  inDom,
  render,
  testQueryClient,
  type,
  waitFor,
  type Dom,
} from "./fixtures/dom"

const overview = {
  asOf: "2026-10-16T00:00:00Z",
  rulesets: [{ id: "rules", code: "Shared gameplay", description: null }],
  assignments: [],
  markets: [],
  seasonSchedules: [],
  seasons: [],
  variants: [
    {
      id: "variant",
      patchId: "patch",
      seasonId: "season",
      patchCode: "patch-october",
      rulesetId: "rules",
      rulesetOrdinal: 1,
      status: "PUBLISHED",
    },
  ],
  releases: [],
}

const change = (id: string, heroId: string, heroCode: string) => ({
  id,
  heroId,
  heroCode,
  sourceKind: "PATCH_NOTES",
  overallKind: "BUFF",
  assessmentVersion: 1,
  summary: "Tăng máu",
  actualLocale: "vi-VN",
  fromHeroRevisionId: null,
  toHeroRevisionId: null,
  changes: [
    {
      id: `${id}-hp`,
      type: "HERO_STAT_CHANGE",
      changeKind: "BUFF",
      statKey: "HP",
      unitCode: "FLAT",
      oldValue: 3000,
      newValue: 3200,
    },
  ],
})

const hero = (id: string, name: string) => ({
  id,
  kind: "hero",
  translations: [{ locale: "vi-VN", name, aliases: [], description: "" }],
  iconAssetId: null,
})

const page = { url: "http://localhost/game-configuration" }

/** A request the table sends that the test answers itself, with what it sent. */
type Answer = (url: string, init: RequestInit | undefined) => Response | undefined

const balanceRows = [change("change-airi", "airi", "airi"), change("change-violet", "violet", "violet")]

const sharedLinks = [{ url: "https://lienquan.garena.vn/patch", label: "Tiếng Việt", locale: "vi-VN" }]

async function openTable(
  dom: Dom,
  answer: Answer,
  capabilities = ["catalog:read", "patch:write"],
  rows: unknown[] = balanceRows,
  sources: unknown[] = [],
  view: "notes" | "table" = "table",
) {
  const fixture = createHeroFixture()
  const sent: { url: string; method?: string; body: unknown }[] = []
  setFetch(async (input, init) => {
    const url = String(input)
    if (url.endsWith("/admin/me"))
      return Response.json({ issuer: "fixture", subject: "editor", type: "HUMAN", capabilities })
    if (url.endsWith("/admin/patch-variants/variant/hero-changes?locale=vi-VN")) return Response.json(rows)
    if (init?.method === "PUT") {
      sent.push({ url, method: init.method, body: JSON.parse(String(init.body)) })
      const answered = answer(url, init)
      if (answered) return answered
    }
    return fixture.fetcher(input, init)
  })
  answerMediaQueries(dom.window, () => true)
  const { verifySession } = await import("../src/app/auth/session")
  await act(async () => verifySession())
  const { PatchChangesTable } = await import("../src/features/publishing/components/patch-changes/patch-changes-table")
  const client = testQueryClient()
  client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity, staleTime: Infinity } })
  client.setQueryData(["patch-changes", "variant", "vi-VN"], rows)
  client.setQueryData(
    ["reference-catalog", "fixture", "editor", ""],
    [hero("airi", "Airi"), hero("violet", "Violet"), hero("lorion", "Lorion")],
  )
  client.setQueryData(["patch-additional-notes", "variant", "vi-VN"], { body: "", version: 0 })
  client.setQueryData(["patch-sources", "variant"], sources)
  for (const kind of ["items", "enchantments", "arcana", "spells"])
    client.setQueryData(["warehouse", "changes", kind, "rules", "vi-VN"], [])
  await render(<PatchChangesTable variantId="variant" overview={overview as never} locale="vi-VN" />, {
    client,
    wrap: (node) => <MemoryRouter initialEntries={[view === "table" ? "/?heroView=table" : "/"]}>{node}</MemoryRouter>,
  })
  return { client, sent }
}

const noContent = () => new Response(null, { status: 204 })

test("an editor arranges the heroes of a patch and the new order is saved for every change set", async () => {
  await inDom(page, async (dom) => {
    const { client, sent } = await openTable(dom, noContent)
    const invalidated: unknown[] = []
    const invalidate = client.invalidateQueries.bind(client)
    client.invalidateQueries = (filters, options) => {
      invalidated.push(filters?.queryKey)
      return invalidate(filters, options)
    }

    await click(await waitFor(() => button("Sắp xếp tướng")), "order button")
    await click(button("Đưa Airi xuống"), "move down")
    await click(button("Lưu thứ tự"), "save")

    assert.deepEqual(
      sent.map((request) => request.body),
      [{ changeSetIds: ["change-violet", "change-airi"] }],
    )
    assert.deepEqual(invalidated, [["patch-changes"]])
    await waitFor(() => !document.querySelector('[role="dialog"]'), "The dialog closes after saving")
  })
})

test("a patch that changed meanwhile asks the editor to reopen the order from the new list", async () => {
  await inDom(page, async (dom) => {
    const { sent } = await openTable(dom, () =>
      Response.json(
        { type: "about:blank", status: 409, code: "HERO_PATCH_CHANGE_CONFLICT", detail: "Changed." },
        { status: 409, headers: { "content-type": "application/problem+json" } },
      ),
    )

    await click(await waitFor(() => button("Sắp xếp tướng")), "order button")
    await click(button("Đưa Airi xuống"), "move down")
    await click(button("Lưu thứ tự"), "save")

    assert.equal(sent.length, 1)
    const alert = await waitFor(() => document.querySelector('[role="dialog"] [role="alert"]'))
    assert.match(alert.textContent ?? "", /vừa thay đổi/)
  })
})

test("readers without patch:write see the heroes without the order button", async () => {
  await inDom(page, async (dom) => {
    await openTable(dom, noContent, ["catalog:read"])

    await waitFor(() => document.querySelector('button[aria-label="Xem thay đổi Violet"]'))
    assert.equal(button("Sắp xếp tướng"), undefined)
  })
})

test("an editor rewrites a recorded change set from its detail and the same lines are sent back", async () => {
  await inDom(page, async (dom) => {
    const { sent } = await openTable(dom, noContent, ["catalog:read", "patch:write"], balanceRows, sharedLinks)

    await click(await waitFor(() => button("Xem thay đổi Airi")), "hero detail")
    await click(await waitFor(() => button("Sửa thay đổi")), "edit button")
    const summary = await waitFor(() =>
      document.querySelector<HTMLTextAreaElement>(
        '[role="dialog"] textarea[placeholder="Tóm tắt thay đổi của tướng…"]',
      ),
    )
    assert.equal(summary.value, "Tăng máu")
    await type(summary, "Tăng máu cơ bản")
    await click(button("Lưu thay đổi"), "save")

    await waitFor(() => sent.length === 1, "The edit is sent")
    assert.equal(sent[0].url, "/api/wiki/v1/admin/hero-changes/change-airi")
    assert.deepEqual(sent[0].body, {
      summaryTranslations: [{ locale: "vi-VN", summary: "Tăng máu cơ bản" }],
      changes: [{ type: "STAT", changeKind: "BUFF", statKey: "HP", unit: "FLAT", oldValue: 3000, newValue: 3200 }],
    })
    await waitFor(() => button("Sửa thay đổi"), "The detail shows the lines again after saving")
  })
})

test("a patch without links of its own asks for one before a hero's change is saved", async () => {
  await inDom(page, async (dom) => {
    const { sent } = await openTable(dom, noContent)

    await click(await waitFor(() => button("Xem thay đổi Airi")), "hero detail")
    await click(await waitFor(() => button("Sửa thay đổi")), "edit button")
    await waitFor(() => /Patch chưa có link nguồn/.test(document.body.textContent ?? ""), "The missing link is named")
    await click(button("Lưu thay đổi"), "save")

    await waitFor(() => document.querySelector('[role="dialog"] [role="alert"]'), "The ask becomes an alert")
    assert.equal(sent.length, 0)
  })
})

test("a change set that is locked keeps the editor open and says why", async () => {
  await inDom(page, async (dom) => {
    await openTable(
      dom,
      (url) =>
        url.endsWith("/admin/hero-changes/change-airi")
          ? Response.json(
              { type: "about:blank", status: 409, code: "HERO_PATCH_CHANGE_LOCKED", detail: "Locked." },
              { status: 409, headers: { "content-type": "application/problem+json" } },
            )
          : undefined,
      ["catalog:read", "patch:write"],
      balanceRows,
      sharedLinks,
    )

    await click(await waitFor(() => button("Xem thay đổi Airi")), "hero detail")
    await click(await waitFor(() => button("Sửa thay đổi")), "edit button")
    await click(await waitFor(() => button("Lưu thay đổi")), "save")

    await waitFor(() => document.body.textContent?.includes("đang bị khóa"), "The lock is explained")
    assert.ok(button("Lưu thay đổi"), "The editor stays open")
  })
})

test("heroes whose changes only fix bugs are listed apart from the balance changes", async () => {
  await inDom(page, async (dom) => {
    const fix = {
      ...change("change-lorion", "lorion", "lorion"),
      overallKind: "FIX",
      summary: "Sửa lỗi chiêu 1 bị kẹt.",
      changes: [{ id: "stuck", type: "HERO_OTHER_CHANGE", changeKind: "FIX", description: "Chiêu 1 bị kẹt." }],
    }
    await openTable(dom, noContent, ["catalog:read", "patch:write"], [...balanceRows, fix])

    const fixes = await waitFor(() => document.querySelector('section[aria-labelledby="hero-fix-list-title"]'))
    assert.match(fixes.textContent ?? "", /Sửa lỗi và tối ưu/)
    assert.match(fixes.textContent ?? "", /Sửa lỗi chiêu 1 bị kẹt\./)
    assert.equal(document.querySelector('table button[aria-label="Xem thay đổi Lorion"]'), null)
    assert.ok(document.querySelector('table button[aria-label="Xem thay đổi Airi"]'))

    await click(button("Xem sửa lỗi Lorion", fixes), "fix row")
    await waitFor(() => button("Sửa thay đổi"), "The fix opens in the same detail")
  })
})

test("a patch names its links once: hero rows carry none, and a rewritten change cites the patch's links", async () => {
  await inDom(page, async (dom) => {
    const { sent } = await openTable(dom, noContent, ["catalog:read", "patch:write"], balanceRows, sharedLinks)

    const strip = await waitFor(() => document.querySelector('[aria-label="Nguồn ghi chú cập nhật"]'))
    assert.equal(strip.querySelector("a")?.getAttribute("href"), "https://lienquan.garena.vn/patch")
    await waitFor(() => button("Xem thay đổi Airi"))
    assert.doesNotMatch(document.querySelector("table")?.textContent ?? "", /Từ ghi chú cập nhật/)

    await click(button("Xem thay đổi Airi"), "hero detail")
    await click(await waitFor(() => button("Sửa thay đổi")), "edit button")
    await waitFor(() => /Nguồn: 1 link chung của patch\./.test(document.body.textContent ?? ""))
    assert.doesNotMatch(document.body.textContent ?? "", /Link riêng/)
    await click(button("Lưu thay đổi"), "save")

    await waitFor(() => sent.length === 1, "The edit is sent")
    assert.equal("sourceUrl" in (sent[0].body as object), false, "A hero's change sends no link of its own")
  })
})

const notesRows = [
  {
    ...change("change-airi", "airi", "airi"),
    reason: { text: "Airi cần trụ lâu hơn ở giữa trận.", locale: "vi-VN", version: 1 },
  },
  {
    ...change("change-violet", "violet", "violet"),
    overallKind: "NERF",
    summary: "Giảm máu",
    changes: [{ ...change("change-violet", "violet", "violet").changes[0], changeKind: "NERF", newValue: 2800 }],
  },
]

const card = (name: string) =>
  [...document.querySelectorAll<HTMLElement>("article[aria-labelledby]")].find(
    (article) => document.getElementById(article.getAttribute("aria-labelledby") ?? "")?.textContent === name,
  )

test("a patch's heroes read like the Wiki by default: summary, the developer's reason and each line before and after", async () => {
  await inDom(page, async (dom) => {
    await openTable(dom, noContent, ["catalog:read", "patch:write"], notesRows, [], "notes")

    const airi = await waitFor(() => card("Airi"))
    assert.match(airi.textContent ?? "", /Tăng máu/)
    assert.match(airi.querySelector("figure")?.textContent ?? "", /Lý do chỉnh sửa.*Airi cần trụ lâu hơn ở giữa trận\./)
    assert.match(airi.textContent ?? "", /Trước3000Sau3200/)
    assert.equal(document.querySelector("table"), null)
  })
})

test("picking an assessment shows only the heroes it was given to", async () => {
  await inDom(page, async (dom) => {
    await openTable(dom, noContent, ["catalog:read", "patch:write"], notesRows, [], "notes")

    const filters = await waitFor(() => document.querySelector<HTMLElement>('[aria-label="Lọc theo đánh giá"]'))
    await click(button("Giảm sức mạnh", filters), "nerf filter")
    assert.equal(card("Airi")?.hidden, true)
    assert.equal(card("Violet")?.hidden, false)
    await click(button("Tất cả", filters), "all filter")
    assert.equal(card("Airi")?.hidden, false)
  })
})

test("a hero's card opens the same detail the table opens", async () => {
  await inDom(page, async (dom) => {
    await openTable(dom, noContent, ["catalog:read", "patch:write"], notesRows, [], "notes")

    await click(await waitFor(() => button("Đánh giá, sửa Airi")), "card button")
    await waitFor(() => button("Sửa thay đổi"), "The detail opens")
  })
})

test("readers without patch:write open a card's detail without the editing words", async () => {
  await inDom(page, async (dom) => {
    await openTable(dom, noContent, ["catalog:read"], notesRows, [], "notes")

    await waitFor(() => button("Chi tiết Violet"))
    assert.equal(button("Đánh giá, sửa Violet"), undefined)
  })
})

test("the table stays one press away", async () => {
  await inDom(page, async (dom) => {
    await openTable(dom, noContent, ["catalog:read", "patch:write"], notesRows, [], "notes")

    const views = await waitFor(() => document.querySelector<HTMLElement>('[aria-label="Cách xem thay đổi"]'))
    await click(button("Bảng", views), "table view")
    await waitFor(() => document.querySelector('table button[aria-label="Xem thay đổi Airi"]'), "The table is shown")
    assert.equal(card("Airi"), undefined)
  })
})
