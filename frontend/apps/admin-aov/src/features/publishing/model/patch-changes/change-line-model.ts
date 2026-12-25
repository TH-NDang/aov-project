import { changeMovement } from "@aov/ui/lib/change-direction"
import { mechanicSkillKey } from "@aov/ui/lib/skill-rank-values"
import type { Skill } from "@/lib/hero-types"
import { skillLabel } from "../skills/hero-skills"
import { emptyRow, type ChangeKind, type ChangeRow, type ChangeRowType } from "./patch-change-model"

/**
 * What a line is about. A skill is one target whether the line compares its numbers or describes it: the server keeps
 * the first as a skill change and the second as a mechanic note, and the editor only sees the skill.
 */
export type LineTarget = `skill:${string}` | Exclude<ChangeRowType, "SKILL">

/** The skill a line belongs to, by its key; undefined for a line about anything else. */
export function lineSkillKey(row: ChangeRow, skills: readonly Skill[]): string | undefined {
  if (row.type === "SKILL") return row.key
  return row.type === "MECHANIC" ? mechanicSkillKey(row.key, skills) : undefined
}

export function lineTarget(row: ChangeRow, skills: readonly Skill[]): LineTarget {
  const key = lineSkillKey(row, skills)
  if (key !== undefined) return `skill:${key}`
  return row.type as Exclude<ChangeRowType, "SKILL">
}

/**
 * How a mechanic note names a skill: as it was recorded, the way patch notes do, or by its key when that name means
 * another variant. The recorded name stays because what the mechanic did before is filed under it.
 */
function noteName(skillKey: string, skills: readonly Skill[], recorded?: string) {
  if (recorded && mechanicSkillKey(recorded, skills) === skillKey) return recorded
  const skill = skills.find((item) => item.skillKey === skillKey)
  const label = skill && skillLabel(skill)
  return label && mechanicSkillKey(label, skills) === skillKey ? label : skillKey
}

/** A line turned to another target. What was typed stays, so a wrong pick costs nothing. */
export function aimLine(row: ChangeRow, target: LineTarget, skills: readonly Skill[]): ChangeRow {
  if (target === lineTarget(row, skills)) return row
  if (!target.startsWith("skill:"))
    return { ...row, type: target as Exclude<ChangeRowType, "SKILL">, key: "", field: "", unit: "" }
  const skillKey = target.slice("skill:".length)
  return row.type === "SKILL" && row.field
    ? { ...row, key: skillKey }
    : { ...row, type: "MECHANIC", key: noteName(skillKey, skills, row.noteName), field: "", unit: "" }
}

/** Names the number a skill's line compares. Without a name the line only describes the skill. */
export function nameLineField(row: ChangeRow, field: string, skills: readonly Skill[]): ChangeRow {
  const skillKey = lineSkillKey(row, skills)
  if (skillKey === undefined) return { ...row, field }
  if (!field.trim()) return { ...row, type: "MECHANIC", key: noteName(skillKey, skills, row.noteName), field: "" }
  return { ...row, type: "SKILL", key: skillKey, field, noteName: row.type === "MECHANIC" ? row.key : row.noteName }
}

export const newLine = (target: LineTarget, skills: readonly Skill[]) => aimLine(emptyRow("OTHER"), target, skills)

/** Which way a stat or skill line's numbers went and what that did to the hero, when they can be read. */
export function lineMovement(row: ChangeRow) {
  if ((row.type !== "STAT" && row.type !== "SKILL") || !row.oldValue.trim() || !row.newValue.trim()) return null
  return changeMovement({
    statKey: row.type === "STAT" ? row.key : null,
    skillKey: row.type === "SKILL" ? row.key : null,
    fieldKey: row.type === "SKILL" ? row.field : null,
    oldValue: row.oldValue,
    newValue: row.newValue,
  })
}

/**
 * The label a line carries: the one picked for it, else what its numbers say, else the label picked for the whole hero.
 * Empty while none of the three is known.
 */
export function lineKind(row: ChangeRow, heroKind: string): ChangeKind | "" {
  if (row.kind) return row.kind
  const effect = lineMovement(row)?.effect
  if (effect === "BUFF" || effect === "NERF") return effect
  // A release is said of the hero, never of a line.
  return heroKind === "RELEASE" ? "OTHER" : (heroKind as ChangeKind | "")
}
