import assert from "node:assert/strict"
import { before, test } from "node:test"
import type { Revision } from "../src/lib/hero-types"
import { button, click, render, type, waitFor, withDom } from "./fixtures/dom"
import { fakeBackend, json, page } from "./fixtures/network"
import { sessionRoutes, signIn } from "./fixtures/session"

const stats = (HP: number) => ({
  combatStats: { values: [{ statKey: "HP", unit: "FLAT", baseValue: HP }] },
})
const revision = {
  id: "after",
  heroId: "airi",
  rulesetId: "rules",
  effectiveFromPatchVariantId: "patch",
  sourceRevisionId: "before",
} as Revision
const backend = fakeBackend(
  sessionRoutes({ capabilities: ["catalog:read", "patch:write"] }),
  ({ method, pathname }) => {
    if (pathname === "/admin/patch-variants/patch/hero-changes")
      return method === "GET" ? json([]) : json({ id: "change" }, 201)
    if (pathname === "/admin/hero-changes/change/assessment") return json({})
    if (pathname === "/admin/heroes/airi/skill-images") return page([])
    const content = { before: stats(3000), after: stats(3200) }[pathname.split("/").at(-1) ?? ""]
    return content && json({ revision: { ...revision, sections: {} }, content })
  },
)
withDom({ globals: () => ({ fetch: backend.fetch }) })
before(signIn)

test("a published snapshot offers what differs from its source and is recorded against both snapshots", async () => {
  const { PatchChangeForm } = await import("../src/features/publishing/components/patch-changes/patch-change-form")
  await render(<PatchChangeForm revision={revision} locale="vi-VN" />)

  await waitFor(() => document.body.textContent?.includes("Đã lấy 1 khác biệt với bản nguồn."))
  await type(document.querySelector("textarea")!, "Tăng máu")
  await click(button("Lưu thay đổi"), "save")

  const writes = () =>
    backend.requests.filter(({ method, pathname }) => method !== "GET" && pathname.startsWith("/admin"))
  await waitFor(() => writes().length === 2, "The change and its assessment are written")
  assert.deepEqual(writes()[0]?.body, {
    heroId: "airi",
    sourceKind: "SNAPSHOT",
    fromHeroRevisionId: "before",
    toHeroRevisionId: "after",
    introducesHero: false,
    summaryTranslations: [{ locale: "vi-VN", summary: "Tăng máu" }],
    changes: [{ type: "STAT", changeKind: "BUFF", statKey: "HP", unit: "FLAT", oldValue: 3000, newValue: 3200 }],
  })
  assert.deepEqual(writes()[1]?.body, { kind: "BUFF", expectedVersion: 0 })
})
