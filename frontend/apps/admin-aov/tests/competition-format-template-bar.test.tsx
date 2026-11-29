import assert from "node:assert/strict"
import { after, test } from "node:test"
import type { CompetitionPlan, CompetitionStage, FormatTemplate, PlannedMatch } from "@aov/community-contracts"
import type { Workspace } from "../src/features/competition/workspace/parts"
import { answerConfirm, button, click, render, waitFor, withDom } from "./fixtures/dom"

withDom({ url: "http://localhost:5175/tournaments/event?step=format" })

const { formatTemplateApi } = await import("../src/features/competition/format-template-api")
const { FormatTemplateBar } = await import("../src/features/competition/formats/format-template-bar")
const { ConfirmDialogHost } = await import("../src/components/confirm-dialog")

const rules = {
  code: "GROUP",
  name: "Vòng bảng",
  format: "ROUND_ROBIN",
  bestOf: 5,
  legs: 2,
  winPoints: 1,
  lossPoints: 0,
  advance: 6,
  tieBreakers: ["GAME_DIFF", "GAME_WINS"],
  draftRule: "GLOBAL",
  sideSelection: null,
  rulesNote: null,
} as const
const aog: FormatTemplate = {
  id: "aog",
  version: 0,
  name: "AOG · 9 đội",
  stages: [{ ...rules, tieBreakers: [...rules.tieBreakers] }],
  createdAt: "2026-11-29T00:00:00Z",
  updatedAt: "2026-11-29T00:00:00Z",
  uses: [],
}
const { list } = formatTemplateApi
formatTemplateApi.list = async () => [aog]
after(() => Object.assign(formatTemplateApi, { list }))

const own: CompetitionStage = {
  ...rules,
  tieBreakers: [...rules.tieBreakers],
  code: "VONG_BANG",
  name: "Mùa giải chính",
  bestOf: 3,
  sourceUrl: "https://example.com",
  patches: [{ label: "1.60", releasedOn: "2026-09-01" }],
  teamIds: [],
}
const played = { key: "m1", stageCode: "VONG_BANG", round: 1, bestOf: 3 } as PlannedMatch

function workspace(plan: Partial<CompetitionPlan>, changes: Partial<CompetitionPlan>[]) {
  return {
    access: { actorKey: "owner", canRead: true, canWrite: true },
    canEdit: true,
    entry: { content: { tournament: { name: "AOG Mùa Đông 2026" } } },
    plan: { sourceUrl: "", stages: [], matches: [], ...plan },
    changeAll: (patch: Partial<CompetitionPlan>) => changes.push(patch),
    change: (key: keyof CompetitionPlan, value: unknown) => changes.push({ [key]: value }),
  } as unknown as Workspace
}

test("a tournament with rules of its own names the difference and goes back to the format, keeping its stages", async () => {
  const changes: Partial<CompetitionPlan>[] = []
  const ws = workspace(
    { stages: [own], matches: [played], formatTemplate: { id: "aog", version: 0, name: aog.name } },
    changes,
  )
  const view = await render(
    <>
      <FormatTemplateBar ws={ws} />
      <ConfirmDialogHost />
    </>,
  )

  await waitFor(() => /Khác mẫu/.test(view.container.textContent ?? ""))
  assert.match(view.container.textContent ?? "", /Mùa giải chính: BO5 → BO3/)
  await click(button("Đưa về như mẫu", view.container), "back to the format")
  await answerConfirm("Dùng thể thức")

  const [stage] = changes[0]!.stages!
  assert.deepEqual(
    [stage!.code, stage!.name, stage!.bestOf, stage!.patches?.length],
    ["VONG_BANG", "Mùa giải chính", 5, 1],
  )
  assert.deepEqual(changes[0]!.formatTemplate, { id: "aog", version: 0, name: aog.name })
  await view.unmount()
})

test("a tournament that follows its format says so and offers no way back", async () => {
  const ws = workspace(
    { stages: [{ ...own, bestOf: 5 }], formatTemplate: { id: "aog", version: 0, name: aog.name } },
    [],
  )
  const view = await render(<FormatTemplateBar ws={ws} />)

  await waitFor(() => /Giống mẫu/.test(view.container.textContent ?? ""))
  assert.equal(button("Đưa về như mẫu", view.container), undefined)
  assert.equal(button("Lưu thành mẫu", view.container), undefined)
  await view.unmount()
})

test("a tournament with matches takes only a format with as many stages", async () => {
  const ws = workspace({ stages: [own, { ...own, code: "PLAYOFF", name: "Playoffs" }], matches: [played] }, [])
  const view = await render(<FormatTemplateBar ws={ws} />)

  await click(await waitFor(() => button("Chọn thể thức", view.container)), "pick")
  const option = await waitFor(() => document.querySelector<HTMLButtonElement>('[role="radio"]'))
  assert.equal(option.disabled, true)
  assert.match(option.textContent ?? "", /cần mẫu 2 giai đoạn/)
  await view.unmount()
})
