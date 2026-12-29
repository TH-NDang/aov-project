import { isCooldownLabel, skillCooldownRanks } from "@aov/ui/lib/skill-kit"
import { skillSlot } from "@aov/ui/lib/skill-rank-values"
import { levelTable, rowKey } from "@aov/ui/lib/skill-variants"
import type { SkillTextLine } from "@aov/ui/lib/skill-text"
import { cooldownReading, reducedCooldown, takesReduction } from "../../../lib/cooldown-reduction.ts"
import type { PublicSkill } from "../../../lib/hero-api"
import { labelledFact, localizedSkillCost } from "../../../lib/hero-skill-labels.ts"
import type { AbilityVersion } from "./ability-versions.ts"
import { plainLine } from "./ability-states.ts"

const sourceOf = (skill: PublicSkill) =>
  skill.effects?.find((effect) => effect.effectType === "SOURCE_SNAPSHOT")?.metadata ?? undefined

/** The ability's one cooldown: as a number, else read from the line the game writes it in ("0.4s"). */
function listedCooldown(skill: PublicSkill): number | null {
  const { value, display } = sourceOf(skill)?.cooldown ?? {}
  if (value != null && value !== "" && Number.isFinite(Number(value))) return Number(value)
  const written = /(\d+(?:\.\d+)?)\s*s/.exec(plainLine(display ?? ""))?.[1]
  return written ? Number(written) : null
}

/** Whether cooldown reduction changes anything on this ability. */
export const isReducible = (skill: PublicSkill) =>
  takesReduction(skill.kind, skillSlot(skill)) &&
  (skillCooldownRanks(skill) ?? [listedCooldown(skill) ?? 0]).some((value) => value > 0)

/** The ability's cooldown from the first to the last rank at a reduction; null when it has none. */
export function cooldownOf(skill: PublicSkill, reduction: number): string | null {
  const ranks = skillCooldownRanks(skill)
  const listed = listedCooldown(skill)
  if (!ranks && !listed) return null
  return cooldownReading(ranks, listed, isReducible(skill) ? reduction : 0)
}

/** What the ability is paid in and how much, in the game's own words; null for one that costs nothing. */
export function costOf(skill: PublicSkill, locale: string): { label: string; value: string } | null {
  const display = sourceOf(skill)?.energyCost?.display
  const cost = display && labelledFact(localizedSkillCost(display, locale), locale)
  return cost && cost.value.trim() !== "0" ? cost : null
}

export interface RankRow {
  /** The row as the game names it. */
  label: string
  values: string[]
  /** The versions these values are of; empty when they are of every version. */
  of: string[]
}

// vi-only: names of rows and words matched in the game's text, never shown.
const DAMAGE_ROW = /^sát thương/i
const SPEED_ROW = /tốc chạy/i
const SAME_DAMAGE =
  /tương đương|(?:same|equal)[^.]{0,20}damage|(?:相同|同等)[^。]{0,8}傷害|เท่ากัน|เท่าเดิม|damage yang sama|setara/i
const SPEEDS_UP =
  /tăng tốc|speed(?:s|ing)?(?: \w+)? up|(?:gain|increas)[^.]{0,40}movement speed|(?:增加|提升|提高)[^。]{0,12}(?:移動速度|移速|跑速)|加速|เพิ่มความเร็ว|mempercepat|(?:menambah|meningkatkan)[^.]{0,30}movement speed/i

/** Words that give a row's figure without writing it: "deals the same damage", "and speeds up". */
const hints = (text: string, label: string) =>
  (DAMAGE_ROW.test(label) && SAME_DAMAGE.test(text)) || (SPEED_ROW.test(label) && SPEEDS_UP.test(text))

/** Whether a text gives this figure, on its own and not as part of another one or as a percentage. */
const tells = (text: string, figure: string) =>
  new RegExp(`(?<![\\d.,])${figure.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\d%]|[.,]\\d| ?%)`).test(text)

const wordsOf = (lines: readonly SkillTextLine[] | null) =>
  (lines ?? []).map((line) => plainLine(`${line.lead ?? ""} ${line.text}`)).join("\n")

/**
 * The rank tables of every version as one: a row they agree on is written once, the others name the version they are of. The
 * game often repeats the whole table in every form, so a row whose figure only some versions tell is of those.
 */
export function rankTable(
  skills: readonly PublicSkill[],
  reduction: number,
  { versions, intro }: { versions: readonly AbilityVersion[]; intro: readonly SkillTextLine[] | null },
) {
  const labelOf = (skill: PublicSkill) => versions.find((version) => version.skill === skill)!.label
  /** The versions that tell a row's figure, when that sets them apart from the others. */
  const tellers = (label: string, figure: string | undefined) => {
    if ((skills.length < 2 && !intro) || isCooldownLabel(label) || !figure) return []
    if (tells(wordsOf(intro), figure)) return []
    const found = versions.filter((version) => {
      const text = `${wordsOf(version.lines)}\n${plainLine(version.raw ?? "")}`
      return tells(text, figure) || hints(text, label)
    })
    const every = versions.filter((version) => intro || !version.state).every((version) => found.includes(version))
    return every ? [] : found.map((version) => version.label)
  }

  const tables = skills.map((skill) => ({ skill, ...levelTable(skill) }))
  const columns = tables.reduce<string[]>((most, { columns }) => (columns.length > most.length ? columns : most), [])
  const rows: (RankRow & { key: string })[] = []
  for (const table of tables) {
    const cut = isReducible(table.skill) ? reduction : 0
    for (const row of table.rows) {
      const cooldown = isCooldownLabel(row.label)
      const values = row.values.map((value) => {
        const written = String(value ?? "").trim()
        const seconds = Number(written.replace(",", "."))
        return cooldown && cut && written && Number.isFinite(seconds) ? String(reducedCooldown(seconds, cut)) : written
      })
      const key = rowKey(row.label)
      const known = rows.find((other) => other.key === key && other.values.join("|") === values.join("|"))
      if (known) {
        known.of.push(labelOf(table.skill))
        continue
      }
      // A row with other values stands right under the one of the same name.
      const beside = rows.map((other) => other.key).lastIndexOf(key)
      const next = { key, label: row.label, values, of: [labelOf(table.skill)] }
      rows.splice(beside < 0 ? rows.length : beside + 1, 0, next)
    }
  }
  const all = rows.map(({ label, values, of }): RankRow => ({
    label,
    values,
    of: of.length === skills.length ? tellers(label, values[0]) : of,
  }))
  return { columns, shared: all.filter((row) => !row.of.length), own: all.filter((row) => row.of.length) }
}
