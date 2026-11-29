import type { CompetitionPlan, CompetitionStage } from "./competition"

/**
 * The rules of one stage that a shared format keeps (spec 04, shared formats): how it is played, scored and left.
 * Its teams, days, game updates and sources belong to each tournament, so a format never holds them.
 */
export type FormatStage = Pick<
  CompetitionStage,
  "code" | "name" | "format" | "bestOf" | "legs" | "winPoints" | "lossPoints" | "advance" | "tieBreakers"
> & {
  draftRule: CompetitionStage["draftRule"]
  sideSelection: CompetitionStage["sideSelection"]
  rulesNote: string | null
}

/** The shared format a plan copied its stages from, at the format's version of that moment. */
export type FormatTemplateRef = { id: string; version: number; name: string }

/** A tournament that remembers a format: the version it copied and whether its stages still carry the format's rules. */
export type FormatTemplateUse = { tournamentId: string; templateVersion: number; same: boolean }

export type FormatTemplate = {
  id: string
  version: number
  name: string
  note?: string | null
  stages: FormatStage[]
  createdAt: string
  updatedAt: string
  editedByName?: string | null
  uses: FormatTemplateUse[]
}

/** What Admin sends to create a format, or to change one at the version it read. */
export type FormatTemplateWrite = { version?: number; name: string; note?: string | null; stages: FormatStage[] }

/** The rules of a tournament's stage, without what belongs to that tournament alone. */
export const formatStageOf = (stage: CompetitionStage): FormatStage => ({
  code: stage.code,
  name: stage.name,
  format: stage.format,
  bestOf: stage.bestOf,
  legs: stage.legs,
  winPoints: stage.winPoints,
  lossPoints: stage.lossPoints,
  advance: stage.advance,
  tieBreakers: [...stage.tieBreakers],
  draftRule: stage.draftRule ?? null,
  sideSelection: stage.sideSelection ?? null,
  rulesNote: stage.rulesNote?.trim() ? stage.rulesNote : null,
})

/** A stage played by these rules, before a tournament adds its own teams, updates and source. */
export const stageOfFormat = (rules: FormatStage, sourceUrl = ""): CompetitionStage => ({
  ...rules,
  sourceUrl,
  patches: [],
  teamIds: [],
})

const RULE_KEYS = [
  "format",
  "bestOf",
  "legs",
  "winPoints",
  "lossPoints",
  "advance",
  "tieBreakers",
  "draftRule",
  "sideSelection",
  "rulesNote",
] as const satisfies readonly (keyof FormatStage)[]

/** One rule of one stage, as the format has it and as the tournament has it. */
export type FormatDifference = {
  /** The position of the stage, from 0. */
  stage: number
  key: (typeof RULE_KEYS)[number] | "stages"
  template: unknown
  plan: unknown
}

/**
 * How a tournament's stages differ from a format, by the same rule the service answers `same` with: stage by stage in
 * playing order, on how each stage is played, scored and left. Names and codes are the tournament's own, since its
 * matches are filed under them.
 */
export function formatDifferences(template: FormatStage[], stages: CompetitionStage[]): FormatDifference[] {
  if (template.length !== stages.length)
    return [
      {
        stage: Math.min(template.length, stages.length),
        key: "stages",
        template: template.length,
        plan: stages.length,
      },
    ]
  return template.flatMap((rules, index) => {
    const own = formatStageOf(stages[index]!)
    return RULE_KEYS.filter((key) => JSON.stringify(rules[key] ?? null) !== JSON.stringify(own[key] ?? null)).map(
      (key) => ({ stage: index, key, template: rules[key] ?? null, plan: own[key] ?? null }),
    )
  })
}

export const sameAsFormat = (template: FormatStage[], stages: CompetitionStage[]) =>
  formatDifferences(template, stages).length === 0

/**
 * The plan's stages played by a format's rules. Each stage keeps what is the tournament's own: its teams, game updates
 * and source, found by code and then by place. A plan with matches also keeps its stage codes and names, since the
 * matches are filed under them, and then takes only a format with as many stages; null otherwise.
 */
export function stagesByFormat(
  template: FormatStage[],
  plan: Pick<CompetitionPlan, "stages" | "matches" | "sourceUrl">,
): CompetitionStage[] | null {
  const played = plan.matches.length > 0
  if (played && template.length !== plan.stages.length) return null
  return template.map((rules, index) => {
    const own = played
      ? plan.stages[index]
      : (plan.stages.find((stage) => stage.code === rules.code) ?? plan.stages[index])
    return {
      ...stageOfFormat(rules, own?.sourceUrl || plan.sourceUrl),
      ...(played && own ? { code: own.code, name: own.name } : {}),
      patches: own?.patches ?? [],
      teamIds: own?.teamIds ?? [],
    }
  })
}
