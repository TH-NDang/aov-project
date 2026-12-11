import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { RecordedChange } from "../src/features/publishing/components/patch-changes/patch-change-lines"
import type { Skill } from "@/lib/hero-types"
import type { ChangeRow } from "../src/features/publishing/model/patch-changes/patch-change-model"
import { createWindow, installWindow } from "./fixtures/dom"
import { fixtureContent } from "./fixtures/hero-workspace-data"

const cooldown = (changeKind: string, newValue = "12 - 0.4*(rank-1)"): RecordedChange => ({
  id: "skill-line-1",
  type: "HERO_SKILL_CHANGE",
  changeKind,
  skillKey: "skill-2-1",
  fieldKey: "cooldownSeconds",
  oldValue: "12",
  newValue,
})

const skill: Skill = {
  skillKey: "skill-2-1",
  kind: "ACTIVE",
  formKey: null,
  displayOrder: 2,
  iconAssetId: null,
  translations: [],
  effects: [],
}

test("a shorter cooldown keeps its buff label in the buff colour, its formula the glossary's way, and its cells carry what each did", async () => {
  const dom = createWindow("http://localhost")
  let restoreGlobals = () => {}
  restoreGlobals = installWindow(dom.window)
  const { ChangeLines } = await import("../src/features/publishing/components/patch-changes/patch-change-lines")
  const { createRoot } = await import("react-dom/client")
  const root = createRoot(dom.window.document.getElementById("root")!)
  const document = dom.window.document
  const client = new QueryClient()
  const render = (change: RecordedChange) =>
    act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <ChangeLines
            changes={[change]}
            content={{ ...fixtureContent, SKILLS: { skills: [skill], sources: [] } }}
            locale="vi-VN"
          />
        </QueryClientProvider>,
      ),
    )
  try {
    await render(cooldown("BUFF"))
    // The line keeps its own label, a buff in the buff colour, never a bare word for which way the number went.
    const mark = document.querySelector<HTMLElement>("[data-change-kind]")!
    assert.equal(mark.dataset.changeKind, "BUFF")
    assert.equal(mark.textContent, "Tăng sức mạnh")
    assert.equal(document.querySelector("[data-value-direction]"), null)
    assert.doesNotMatch(document.body.textContent ?? "", /mạnh hơn|yếu hơn/)
    assert.deepEqual(
      [...document.querySelectorAll("tbody td:last-child")].map((cell) => cell.textContent),
      ["12", "12 (−0.4/cấp chiêu)"],
    )
    assert.doesNotMatch(document.body.textContent ?? "", /số liệu ngược lại/)

    const before = [...document.querySelectorAll<HTMLElement>("tbody tr:first-child td")].slice(0, 6)
    const after = [...document.querySelectorAll<HTMLElement>("tbody tr:last-child td")].slice(0, 6)
    assert.deepEqual(
      after.map((cell) => cell.textContent),
      ["12", ...["11.6", "11.2", "10.8", "10.4", "10"].map((value) => `${value} · Đã đổi, Tăng sức mạnh`)],
    )
    // Rank 1 is the same; every other rank is a shorter wait, so a stronger hero.
    assert.deepEqual(
      after.map((cell) => cell.dataset.rankEffect ?? null),
      [null, "BUFF", "BUFF", "BUFF", "BUFF", "BUFF"],
    )
    for (const cell of before) assert.doesNotMatch(cell.className, /\bbg-/)
    assert.match(after[1].className, /\bbg-/)

    // A label that says the opposite of the numbers is flagged, without changing what the numbers say.
    await render(cooldown("NERF"))
    assert.equal(document.querySelector<HTMLElement>("[data-change-kind]")?.dataset.changeKind, "NERF")
    assert.match(document.body.textContent ?? "", /Nhãn ghi "Giảm sức mạnh", số liệu ngược lại/)

    // A cooldown going up is a nerf: the mark says so in the nerf colour, with no word that reads as a buff.
    await render(cooldown("NERF", "14"))
    const up = document.querySelector<HTMLElement>("[data-change-kind]")!
    assert.equal(up.dataset.changeKind, "NERF")
    assert.equal(up.textContent, "Giảm sức mạnh")
    assert.doesNotMatch(document.body.textContent ?? "", /số liệu ngược lại/)
  } finally {
    await act(async () => root.unmount())
    restoreGlobals()
  }
})

test("the editor offers the label the numbers point to, and warns when the chosen one says the opposite", async () => {
  const dom = createWindow("http://localhost")
  let restoreGlobals = () => {}
  restoreGlobals = installWindow(dom.window)
  const { ChangeKindHint } = await import("../src/features/publishing/components/patch-changes/change-kind-hint")
  const { createRoot } = await import("react-dom/client")
  const root = createRoot(dom.window.document.getElementById("root")!)
  const document = dom.window.document
  const picked: string[] = []
  const row = (kind: ChangeRow["kind"], oldValue = "80", newValue = "60"): ChangeRow => ({
    id: "row-1",
    type: "SKILL",
    kind,
    key: "skill-1-1",
    field: "energyCost",
    unit: "",
    oldValue,
    newValue,
    added: false,
    description: "",
  })
  const render = (value: ChangeRow) =>
    act(async () => root.render(<ChangeKindHint row={value} onPick={(kind) => picked.push(kind)} />))
  const button = () => document.querySelector<HTMLButtonElement>("button")
  try {
    await render(row(""))
    assert.equal(document.body.textContent, 'Số giảm, theo số liệu là "Tăng sức mạnh".Chọn nhãn này')
    assert.equal(document.querySelector('[role="alert"]'), null)
    await act(async () => button()!.click())
    assert.deepEqual(picked, ["BUFF"])

    await render(row("NERF"))
    assert.equal(document.querySelector('[role="alert"]')?.textContent?.includes('không phải "Giảm sức mạnh"'), true)

    // Nothing to add once the label agrees, for a rework, or while a value is still empty.
    await render(row("BUFF"))
    assert.equal(button(), null)
    await render(row("REWORK"))
    assert.equal(button(), null)
    await render(row("", "80", ""))
    assert.equal(button(), null)
  } finally {
    await act(async () => root.unmount())
    restoreGlobals()
  }
})
