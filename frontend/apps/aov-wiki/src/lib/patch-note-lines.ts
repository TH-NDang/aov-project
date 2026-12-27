/**
 * Reads the recorded changes of a hero into lines that carry no markup: the static pages write them as HTML, and the
 * share service draws them on the picture of a hero's link (ADR-087). `change-list.tsx` lays out the same changes for
 * the app.
 */
import { fieldPolarity } from "@aov/ui/lib/change-direction"
import { localeText } from "@aov/ui/lib/locale-text"
import { mechanicSkillKey, type RankSkill } from "@aov/ui/lib/skill-rank-values"
import { readChangeValues, type ChangeValues } from "./change-values.ts"
import type { PublishedChange } from "./published-change-subjects.ts"
import { heroRoleLabels, plainText } from "./seo/page-meta.ts"
import { changeFieldLabel, changeSkillLabel, readerWords, type HeroChangeItem } from "./wiki-change-format.ts"

/** One recorded change of a hero as the public API sends it; a stat's values come as numbers. */
export interface NoteLine extends Omit<HeroChangeItem, "oldValue" | "newValue"> {
  oldValue?: string | number | null
  newValue?: string | number | null
  sortOrder?: number
  roleCode?: string | null
  added?: boolean | null
  mediaRole?: string | null
}

/** One row of GET /patches/{id}/changes: a hero's change set, an armory entry's change, or a removed talent. */
export interface NoteRow extends Omit<PublishedChange, "changes"> {
  changes?: NoteLine[]
}

/** A skill as the hero's details send it: its key places a change in the kit, its name heads it. */
export interface NoteSkill {
  skillKey?: string | null
  name?: string | null
  kind?: string | null
  displayOrder?: number | null
  effects?: RankSkill["effects"]
}

/** One change, read: what it is about, what is said of it, and its values before and after. */
export interface ReadLine {
  label: string | null
  said: string
  values?: ChangeValues
  /** Its own kind, where the hero's changes are of more than one. */
  kind: string | null
}

/** The changes of one ability under its name, or those of no ability under none. */
export interface NoteGroup {
  title: string | null
  lines: ReadLine[]
}

/** Where a skill sits in the kit, as change-list.tsx orders it: the passive, then the skills by slot, then the rest. */
function kitOrder(key: string) {
  if (key === "passive" || key === "capture-passive") return 0
  const slot = /^(?:capture-)?skill-(\d+)/.exec(key)?.[1]
  return slot === undefined ? Number.MAX_SAFE_INTEGER : Number(slot)
}

const MEDIA_NAMES: Record<string, [string, string]> = {
  HEAD: ["Ảnh đại diện", "Head"],
  PORTRAIT: ["Ảnh chân dung", "Portrait"],
  SPLASH: ["Ảnh nền", "Splash art"],
}

/** Readable values: a stat's number as text, so it reads like a skill's. */
const asText = (value: string | number | null | undefined) =>
  value === null || value === undefined ? null : String(value)

/** A row whose values are all text: stats come as numbers, and the readers of values take text. */
export const textValues = <Row extends NoteRow>(row: Row) => ({
  ...row,
  changes: row.changes?.map((line) => ({
    ...line,
    oldValue: asText(line.oldValue),
    newValue: asText(line.newValue),
  })),
})

/** One change as it reads; `named` when the name of its ability already says what it is about. */
function readLine(
  line: NoteLine,
  skills: readonly NoteSkill[],
  locale: string,
  { named, marked }: { named: boolean; marked: boolean },
): ReadLine {
  const t = localeText(locale)
  const kind = marked && line.changeKind && line.changeKind !== "OTHER" ? line.changeKind : null
  const { mechanic, description } = readerWords(line)
  const said = plainText(description)
  const valueKey = line.fieldKey ?? line.statKey
  if (valueKey) {
    const label = changeFieldLabel(valueKey, locale)
    const skill = skills.find((candidate) => candidate.skillKey && candidate.skillKey === line.skillKey)
    const rankSkill = line.skillKey
      ? { skillKey: line.skillKey, kind: skill?.kind ?? "ACTIVE", effects: skill?.effects }
      : undefined
    const values = readChangeValues(
      { oldValue: asText(line.oldValue), newValue: asText(line.newValue), translation: line.translation },
      rankSkill,
      label,
      locale,
      fieldPolarity(valueKey),
    )
    return { label, said, values, kind }
  }
  if (line.type === "HERO_ROLE_CHANGE") {
    const role = (line.roleCode && heroRoleLabels([line.roleCode], locale)[0]) || line.roleCode || ""
    return {
      label: t("Vai trò", "Role"),
      said: line.added ? t(`Thêm ${role}`, `Added ${role}`) : t(`Bỏ ${role}`, `Removed ${role}`),
      kind,
    }
  }
  if (line.type === "HERO_VISUAL_CHANGE") {
    const media = line.mediaRole ? MEDIA_NAMES[line.mediaRole] : undefined
    return { label: t("Hình ảnh mới", "New artwork"), said: media ? t(...media) : said, kind }
  }
  const label = named ? null : (mechanic ?? (line.type === "HERO_OTHER_CHANGE" ? null : t("Cơ chế", "Mechanic")))
  return { label, said, kind }
}

/** A hero's changes, each ability's together under its name in kit order, the rest after them. */
export function heroNoteGroups(row: NoteRow, skills: readonly NoteSkill[], locale: string): NoteGroup[] {
  const lines = [...(row.changes ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
  const ranked = skills.flatMap((skill) =>
    skill.skillKey
      ? [
          {
            skillKey: skill.skillKey,
            kind: skill.kind ?? "ACTIVE",
            effects: skill.effects,
            displayOrder: skill.displayOrder ?? 0,
          },
        ]
      : [],
  )
  const groups = new Map<string, NoteLine[]>()
  for (const line of lines) {
    const key =
      line.skillKey ||
      (line.type === "HERO_MECHANIC_CHANGE" ? mechanicSkillKey(line.mechanicKey, ranked) : undefined) ||
      ""
    groups.set(key, [...(groups.get(key) ?? []), line])
  }
  const marked = !row.overallKind || lines.some((line) => line.changeKind !== row.overallKind)
  return [...groups]
    .sort(([a], [b]) => kitOrder(a) - kitOrder(b))
    .map(([key, rows]) => {
      const skill = key ? skills.find((candidate) => candidate.skillKey === key) : undefined
      return {
        title: key
          ? [changeSkillLabel(key, locale), skill?.name].filter(Boolean).join(": ") ||
            localeText(locale)("Kỹ năng", "Ability")
          : null,
        lines: rows.map((line) => readLine(line, skills, locale, { named: !!key && !line.skillKey, marked })),
      }
    })
}
