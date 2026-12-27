import { localeText } from "@aov/ui/lib/locale-text"
import { formulaText, mechanicSkillKey } from "@aov/ui/lib/skill-rank-values"
import type { PublicSkill } from "./hero-api"
/** Readable wording for published hero change records. Unknown keys and formulas stay as the source wrote them. */
const text = (locale: string, vietnamese: string, english: string) => localeText(locale)(vietnamese, english)

export interface HeroChangeItem {
  id: string
  type: string
  changeKind?: string | null
  skillKey?: string | null
  fieldKey?: string | null
  statKey?: string | null
  oldValue?: string | null
  newValue?: string | null
  mechanicKey?: string | null
  description?: string | null
  /** What the words of the line say in the reader's language; left out where they are only in Vietnamese. */
  translation?: ChangeLineWords | null
}

/**
 * The reader's words for a line of the notes (ADR-094). The line keeps the Vietnamese ones it was recorded with, which
 * tell its ability and what kind of change it is: readers see these, and the readers of the notes read those.
 */
export interface ChangeLineWords {
  mechanicKey?: string | null
  description?: string | null
  oldValue?: string | null
  newValue?: string | null
}

/** A mechanic's key is sometimes written for readers, such as a skill's name, and sometimes a code like "self-heal". */
const writtenForReaders = (key: string | null | undefined) => (key && /[^\w.:-]/.test(key) ? key : null)

/** What a line of the notes says to the reader: the name of its mechanic, where it has one in words, and its text. */
export const readerWords = (line: Pick<HeroChangeItem, "mechanicKey" | "description" | "translation">) => ({
  mechanic: line.translation?.mechanicKey || writtenForReaders(line.mechanicKey),
  description: line.translation?.description || line.description,
})

const FIELDS: Record<string, [string, string]> = {
  shield: ["Lá chắn", "Shield"],
  magicDamage: ["Sát thương phép", "Magic damage"],
  physicalDamage: ["Sát thương vật lý", "Physical damage"],
  trueDamage: ["Sát thương chuẩn", "True damage"],
  cooldownSeconds: ["Hồi chiêu (giây)", "Cooldown (seconds)"],
  attackSpeedPercent: ["Tốc đánh (%)", "Attack Speed (%)"],
  empoweredPhysicalDamage: ["Sát thương vật lý cường hóa", "Empowered physical damage"],
  explosionMagicDamage: ["Sát thương phép khi nổ", "Explosion magic damage"],
  splashDamagePercent: ["Sát thương lan", "Splash damage"],
  bonusDamage: ["Sát thương cộng thêm", "Bonus damage"],
  heal: ["Hồi máu", "Healing"],
  duration: ["Thời gian tác dụng", "Duration"],
  chargeSeconds: ["Hồi mỗi lần tích (giây)", "Time per charge (seconds)"],
  waveCount: ["Số đợt", "Number of waves"],
  baseMagicDamage: ["Sát thương phép cơ bản", "Base magic damage"],
  hitMagicDamage: ["Sát thương phép khi trúng", "Magic damage on hit"],
  pathMagicDamage: ["Sát thương phép trên đường đi", "Magic damage along the path"],
  triangleMagicDamage: ["Sát thương phép vùng tam giác", "Magic damage in the triangle"],
  initialMagicDamage: ["Sát thương phép ban đầu", "Initial magic damage"],
  periodicMagicDamage: ["Sát thương phép theo thời gian", "Periodic magic damage"],
  magicDefenseReduction: ["Giảm giáp phép", "Magic Defense reduction"],
  empoweredAttackDash: ["Lướt khi đánh cường hóa", "Empowered attack dash"],
  energyCost: ["Năng lượng tiêu hao", "Mana cost"],
  stackDecay: ["Mất tầng cộng dồn", "Stack decay"],
  cannonSeparation: ["Tách pháo thành chiêu riêng", "Separate cannon ability"],
  doliaRefreshImmortality: ["Miễn tử sau khi làm mới chiêu", "Immortality after a refresh"],
}

export function changeFieldLabel(key: string | null | undefined, locale: string) {
  if (!key) return text(locale, "Thay đổi", "Change")
  // Keys may carry the skill they belong to, such as "passive.stackDecay" or "skill_2.magicDamage".
  const field = key.slice(key.lastIndexOf(".") + 1)
  const known = FIELDS[field]
  if (known) return text(locale, ...known)
  const words = field.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()
  return text(locale, "Thông số", words.charAt(0).toUpperCase() + words.slice(1))
}

/** Skill keys follow skill-{slot}-{form}; slot 0 is the passive. */
/**
 * The skill a change is about: its own key, or for a mechanic note the skill its name points at, the way the patch
 * notes name it (skill 3, the passive). Such a note then sits with that skill, under its name and icon.
 */
export function changeSkillKey(change: HeroChangeItem, skills: readonly PublicSkill[] = []) {
  if (change.skillKey) return change.skillKey
  return change.type === "HERO_MECHANIC_CHANGE" ? mechanicSkillKey(change.mechanicKey, skills) : undefined
}

export function changeSkillLabel(key: string | null | undefined, locale: string) {
  if (key === "passive" || key === "capture-passive") return text(locale, "Nội tại", "Passive")
  const slot = /^(?:capture-)?skill-(\d+)/.exec(key ?? "")?.[1]
  if (slot === undefined) return null
  return slot === "0" ? text(locale, "Nội tại", "Passive") : `${text(locale, "Chiêu", "Ability")} ${slot}`
}

/**
 * Reads a formula the way the glossary teaches: "12 - 0.4*(rank-1)" is 12 with minus 0.4 per skill level in brackets,
 * and "0.2*physicalAttack" is 20% of the stat. Values that are no formula stay as published.
 */
export function formatChangeValue(value: string | null | undefined, locale: string) {
  if (value == null || value === "") return "—"
  return formulaText(value, locale) ?? value
}

/** Imported notes put the source and an editor's remark in the summary; readers get them apart from the sentence. */
export function parseChangeSummary(summary: string | null | undefined) {
  const parsed: { text: string; source: string | null } = { text: "", source: null }
  const lines: string[] = []
  for (const line of (summary ?? "").split("\n").map((value) => value.trim())) {
    const source = /^Nguồn:\s*(https:\/\/\S+)/i.exec(line)
    if (source) parsed.source = source[1]
    else if (line && !/^Đối chiếu/i.test(line)) lines.push(line)
  }
  parsed.text = lines.join("\n")
  return parsed
}

export { changeSetKind } from "@aov/ui/lib/hero-history"
