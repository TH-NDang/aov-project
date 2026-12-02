import { setFetch } from "./fixtures/dispatch-fetch"
import assert from "node:assert/strict"
import { test } from "node:test"
import * as React from "react"
import { act } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { Revision, Skill } from "@/lib/hero-types"
import type { SkillTextPatch, SkillTextView } from "@/lib/skill-text"
import { patchesUpTo, tallySkillText } from "../src/features/publishing/model/skills/skill-text-catch-up"
import { createWindow, installWindow, waitFor } from "./fixtures/dom"

const nov17: SkillTextPatch = {
  patchVariantId: "nov17",
  patchCode: "2026-11-17",
  lines: [
    {
      changeId: "damage",
      changeSetId: "notes-17",
      skillKey: "skill-3-1",
      fieldKey: "trueDamage",
      oldValue: "60 + 30*(rank-1) + 0.13*physicalAttack",
      newValue: "50 + 25*(rank-1) + 0.2*physicalAttack",
      status: "APPLIED",
      places: ["DESCRIPTION", "LEVEL_TABLE"],
      locales: ["vi-VN"],
    },
    {
      changeId: "range",
      changeSetId: "notes-17",
      skillKey: "skill-3-1",
      fieldKey: "range",
      oldValue: "7.75m",
      newValue: "7.5m",
      status: "NOT_FOUND",
      places: [],
      locales: [],
    },
  ],
  mechanics: [],
}
const nov26: SkillTextPatch = {
  patchVariantId: "nov26",
  patchCode: "2026-11-26",
  lines: [],
  mechanics: [
    { changeId: "slow", changeSetId: "notes-26", mechanicKey: "Chiêu 2", description: "Thêm hiệu ứng làm chậm." },
  ],
}

const revision: Revision = {
  id: "published",
  heroId: "riktor",
  rulesetId: "standard",
  revisionNo: 3,
  state: "PUBLISHED",
  version: 2,
  publicationSequence: 9,
  publishedAt: "2026-10-30T00:00:00Z",
  cause: "GAME_PATCH",
  sourceRevisionId: null,
  effectiveFromPatchVariantId: "oct30",
  sections: {} as Revision["sections"],
}
const ultimate: Skill = {
  skillKey: "skill-3-1",
  kind: "ACTIVE",
  formKey: null,
  displayOrder: 3,
  iconAssetId: null,
  translations: [{ locale: "vi-VN", name: "Diệt quỷ", description: "" }],
  effects: [],
}

test("a draft covers the report up to its own patch, and counts the lines left for an editor", () => {
  assert.deepEqual(patchesUpTo([nov17, nov26], "nov17"), [nov17])
  assert.deepEqual(patchesUpTo([nov17, nov26], "nov26"), [nov17, nov26])
  assert.deepEqual(patchesUpTo([nov17, nov26], "dec10"), [])
  assert.deepEqual(tallySkillText([nov17, nov26]), { written: 1, byHand: 2 })
})

test("the notice offers a draft at the newest patch on the revision readers see, and lists the lines on its draft", async () => {
  const dom = createWindow("http://localhost/hero/riktor")
  Object.defineProperty(dom.window, "matchMedia", {
    configurable: true,
    value: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  })
  const restoreGlobals = installWindow(dom.window)
  let report: SkillTextView = {
    revisionId: "published",
    patchVariantId: "oct30",
    patchCode: "2026-10-30",
    newest: true,
    patches: [nov17, nov26],
  }
  const requests: string[] = []
  const restoreFetch = setFetch(async (input) => {
    const path = String(input).replace("/api/wiki/v1", "")
    if (path === "/auth/refresh") return Response.json({ accessToken: "skill-text-fixture", expiresIn: 3600 })
    requests.push(path)
    if (path === "/admin/heroes/riktor/revisions/published/skill-text") return Response.json(report)
    return Response.json({ code: "NOT_FOUND" }, { status: 404 })
  })
  const { createRoot } = await import("react-dom/client")
  const { HeroSkillTextNotice } = await import("../src/features/publishing/components/workspace/hero-skill-text-notice")
  const root = createRoot(dom.window.document.getElementById("root")!)
  const document = dom.window.document
  // Each case mounts anew: a query keeps the client it was first rendered with.
  let mounts = 0
  const render = async (client: QueryClient, children: React.ReactNode) =>
    act(async () =>
      root.render(
        <QueryClientProvider key={++mounts} client={client}>
          {children}
        </QueryClientProvider>,
      ),
    )
  const fresh = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  const drafts: string[] = []
  try {
    await render(
      fresh(),
      <HeroSkillTextNotice revision={revision} skills={[ultimate]} onDraft={(patch) => drafts.push(patch)} />,
    )
    await waitFor(() => !!document.querySelector('section[aria-label="Mô tả chiêu chưa theo bản mới"]'))
    const notice = document.querySelector("section")!
    assert.match(notice.textContent!, /Mô tả chiêu chưa theo bản 26\/11/)
    assert.match(notice.textContent!, /2 bản cập nhật · 1 số tự thay được · 2 chỗ cần viết tay/)
    assert.match(notice.textContent!, /Chiêu 3 · Sát thương chuẩn/)
    assert.match(notice.textContent!, /Đã thay mô tả, bảng cấp/)
    assert.match(notice.textContent!, /Không thấy số cũ/)
    assert.match(notice.textContent!, /Thêm hiệu ứng làm chậm\./)
    assert.equal(notice.querySelector("details")!.open, false, "the lines stay folded on the published revision")
    await act(async () => notice.querySelector("button")!.click())
    assert.deepEqual(drafts, ["nov26"], "the draft goes to the newest patch of the report")

    // A ruleset that already holds a draft opens it instead.
    let opened = 0
    await render(
      fresh(),
      <HeroSkillTextNotice revision={revision} skills={[ultimate]} openDraftNo={4} onOpenDraft={() => opened++} />,
    )
    await waitFor(() => document.querySelector("section button")?.textContent === "Mở nháp #4")
    await act(async () => document.querySelector<HTMLButtonElement>("section button")!.click())
    assert.equal(opened, 1)

    // The draft at 17/11 lists only that patch, and opens on the line left to write by hand.
    const draft: Revision = {
      ...revision,
      id: "draft",
      state: "DRAFT",
      revisionNo: 4,
      publicationSequence: null,
      publishedAt: null,
      sourceRevisionId: "published",
      effectiveFromPatchVariantId: "nov17",
    }
    await render(fresh(), <HeroSkillTextNotice revision={draft} skills={[ultimate]} />)
    await waitFor(() => !!document.querySelector('section[aria-label="Số liệu kỹ năng của bản nháp"]'))
    const drafted = document.querySelector("section")!
    assert.match(drafted.textContent!, /Nháp theo bản 17\/11/)
    assert.match(drafted.textContent!, /Đã thay 1 số · còn 1 chỗ viết tay/)
    assert.doesNotMatch(drafted.textContent!, /làm chậm/)
    assert.equal(drafted.querySelector("details")!.open, true)
    assert.equal(drafted.querySelector("button"), null, "a draft offers no second draft")

    // A revision that is no longer the one readers see says nothing, nor does one without later changes.
    report = { ...report, newest: false }
    await render(fresh(), <HeroSkillTextNotice revision={revision} skills={[ultimate]} onDraft={() => {}} />)
    await waitFor(() => requests.length >= 4)
    assert.equal(document.querySelector("section"), null)
    report = { ...report, newest: true, patches: [] }
    await render(fresh(), <HeroSkillTextNotice revision={revision} skills={[ultimate]} onDraft={() => {}} />)
    await waitFor(() => requests.length >= 5)
    assert.equal(document.querySelector("section"), null)

    // A baseline draft has no report to read.
    await render(fresh(), <HeroSkillTextNotice revision={{ ...draft, cause: "DATA_BASELINE" }} skills={[]} />)
    assert.equal(requests.length, 5)
  } finally {
    await act(async () => root.unmount())
    restoreFetch()
    dom.window.close()
    restoreGlobals()
  }
})
