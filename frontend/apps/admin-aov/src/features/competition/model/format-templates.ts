import {
  formatDifferences,
  type CompetitionPlan,
  type FormatDifference,
  type FormatStage,
  type FormatTemplate,
  type FormatTemplateUse,
} from "@aov/community-contracts"
import { FORMAT_NAMES } from "../workspace/model"
import { DRAFT_RULE_NAMES, SIDE_SELECTION_NAMES } from "../workspace/stage-rules"

/** A stage of a format in a few words: how it is played and the length of its series. */
export function formatStageLabel(stage: Pick<FormatStage, "format" | "legs" | "bestOf">): string {
  const format =
    stage.format === "ROUND_ROBIN" && stage.legs > 1 ? `Vòng tròn ${stage.legs} lượt` : FORMAT_NAMES[stage.format]
  return `${format ?? stage.format} · BO${stage.bestOf}`
}

const ruleText: Record<Exclude<FormatDifference["key"], "stages">, (value: unknown) => string> = {
  format: (value) => FORMAT_NAMES[String(value)] ?? String(value),
  bestOf: (value) => `BO${value}`,
  legs: (value) => `${value} lượt`,
  winPoints: (value) => `thắng ${value} điểm`,
  lossPoints: (value) => `thua ${value} điểm`,
  advance: (value) => (value ? `${value} đội đi tiếp` : "không xét đi tiếp"),
  tieBreakers: (value) =>
    Array.isArray(value) && value.length ? `bằng điểm xét ${value.length} bước` : "không xét bằng điểm",
  draftRule: (value) => (value ? DRAFT_RULE_NAMES[value as keyof typeof DRAFT_RULE_NAMES] : "chưa ghi cấm chọn"),
  sideSelection: (value) =>
    value ? SIDE_SELECTION_NAMES[value as keyof typeof SIDE_SELECTION_NAMES] : "chưa ghi chọn bên",
  rulesNote: (value) => (value ? "có luật khác" : "không có luật khác"),
}

/** One difference as Admin words it: the stage, then the format's value and the tournament's. */
export function differenceText(difference: FormatDifference, stages: { name: string }[]): string {
  if (difference.key === "stages") return `${difference.template} giai đoạn → ${difference.plan}`
  const name = stages[difference.stage]?.name ?? `Giai đoạn ${difference.stage + 1}`
  const text = ruleText[difference.key]
  if (difference.key === "tieBreakers" || difference.key === "rulesNote") return `${name}: ${text(difference.plan)}`
  return `${name}: ${text(difference.template)} → ${text(difference.plan)}`
}

/**
 * How a plan stands with the format it remembers: the same rules; rules of its own; a format changed since it was
 * copied; or a format removed from the library. A plan that remembers none has no standing.
 */
export type FormatStanding =
  | { kind: "same"; template: FormatTemplate }
  | { kind: "differs"; template: FormatTemplate; differences: string[] }
  | { kind: "changed"; template: FormatTemplate; differences: string[] }
  | { kind: "removed" }

export function formatStanding(
  plan: Pick<CompetitionPlan, "formatTemplate" | "stages">,
  templates: FormatTemplate[],
): FormatStanding | null {
  const ref = plan.formatTemplate
  if (!ref) return null
  const template = templates.find((entry) => entry.id === ref.id)
  if (!template) return { kind: "removed" }
  const differences = formatDifferences(template.stages, plan.stages).map((row) => differenceText(row, plan.stages))
  if (!differences.length) return { kind: "same", template }
  return { kind: ref.version < template.version ? "changed" : "differs", template, differences }
}

/** How a tournament that remembers the format stands, as the library lists it. */
export const standingOfUse = (use: FormatTemplateUse, template: Pick<FormatTemplate, "version">) =>
  use.same ? "same" : use.templateVersion < template.version ? "changed" : "differs"

export const STANDING_NAMES = { same: "Giống mẫu", differs: "Khác mẫu", changed: "Mẫu đã đổi", removed: "Mẫu đã bỏ" }
