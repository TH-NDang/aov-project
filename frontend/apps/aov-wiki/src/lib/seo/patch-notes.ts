import { fieldPolarity } from "@aov/ui/lib/change-direction"
import { changeKindLabel, changeKindTone } from "@aov/ui/lib/change-kinds"
import { localeText } from "@aov/ui/lib/locale-text"
import { mechanicSkillKey, type RankSkill } from "@aov/ui/lib/skill-rank-values"
import { readChangeValues, writtenForReaders } from "../change-values.ts"
import { changeShortWord } from "../change-short-word.ts"
import { heroFormPath } from "../hero-forms.ts"
import { itemChangeLines } from "../item-change-lines.ts"
import { FIX_KIND, isCatalogFix, splitHeroFixes } from "../patch-fixes.ts"
import { changeKind, type PublishedChange } from "../published-change-subjects.ts"
import { warehousePath } from "../wiki-catalog.ts"
import {
  changeFieldLabel,
  changeSetKind,
  changeSkillLabel,
  parseChangeSummary,
  type HeroChangeItem,
} from "../wiki-change-format.ts"
import { heroRoleLabels, patchRelease, plainText, SECTIONS, type PatchLike, type WarehouseTab } from "./page-meta.ts"
import { escapeHtml, heading, link, list, paragraph } from "./static-html.ts"

/** The domains of a patch's notes, in the order the app shows them (use-patch-notes.ts), each under its section's name. */
export const NOTE_DOMAINS = [
  { domain: "HERO", section: "heroes" },
  { domain: "ITEM", section: "items", tab: "items" },
  { domain: "ENCHANTMENT", section: "enchantments", tab: "enchantments" },
  { domain: "ARCANA", section: "arcana", tab: "arcana" },
  { domain: "SPELL", section: "spells", tab: "spells" },
] as const satisfies readonly { domain: string; section: string; tab?: WarehouseTab }[]

export type NoteDomain = (typeof NOTE_DOMAINS)[number]["domain"]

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

/** What one patch changed, by domain; a domain left out changed nothing or was not read. */
export type PatchNotes = Partial<Record<NoteDomain, readonly NoteRow[]>>

/** A skill as the hero's details send it: its key places a change in the kit, its name heads it. */
export interface NoteSkill {
  skillKey?: string | null
  name?: string | null
  kind?: string | null
  displayOrder?: number | null
  effects?: RankSkill["effects"]
}

/** A published hero, with its forms (ADR-024), as far as the notes need it to name and link a change. */
export interface NoteHero {
  id: string
  code: string
  name: string
  skills: readonly NoteSkill[]
  forms?: readonly { id: string; formKey: string; name: string; skills: readonly NoteSkill[] }[]
}

/** What the notes link to: published heroes, and published armory entries by id. */
export interface NoteLinks {
  heroes: readonly NoteHero[]
  entries: ReadonlyMap<string, { tab: WarehouseTab; code: string; name: string }>
}

/** Newest first by the day the Vietnamese market got each patch; a day shared, or none known, goes by creation order. */
export function patchesNewestFirst<T extends PatchLike & { sequence?: number | null }>(patches: readonly T[]): T[] {
  const days = new Map(patches.map((patch) => [patch, patchRelease(patch)?.day ?? ""]))
  return [...patches].sort((a, b) => days.get(b)!.localeCompare(days.get(a)!) || (b.sequence ?? 0) - (a.sequence ?? 0))
}

const titleCase = (code: string) => code.charAt(0).toUpperCase() + code.slice(1)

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

/**
 * Writes the notes of one patch the way the app lists them: heroes, then each armory domain, then the fixes, every entry
 * named with its kind of change and every change as one line. Headings start at `level`.
 */
export function renderPatchNotes(notes: PatchNotes | undefined, links: NoteLinks, locale: string, level = 2) {
  if (!notes) return ""
  const t = localeText(locale)

  /** A kind as the app names it, with the word players use (Buff, Nerf, Rework) when that word says more. */
  const kindText = (kind: string) => {
    const label = changeKindLabel(kind, locale)
    const tone = changeKindTone(kind)
    const word = changeShortWord(kind, tone)
    return ["up", "down", "rework"].includes(tone) && !label.toLowerCase().includes(word.toLowerCase())
      ? `${label} (${word})`
      : label
  }

  const heroOf = (row: NoteRow) => {
    for (const hero of links.heroes) {
      if (hero.id === row.heroId)
        return { name: hero.name, path: `/hero/${encodeURIComponent(hero.code)}`, skills: hero.skills }
      const form = hero.forms?.find((candidate) => candidate.id === row.heroId)
      if (form)
        return {
          name: form.name,
          path: heroFormPath(hero.code, form.formKey, hero.forms),
          skills: form.skills,
        }
    }
    return { name: titleCase(row.heroCode ?? ""), path: null, skills: [] as readonly NoteSkill[] }
  }

  /** One change as a sentence: what changed, how it reads now, and its own kind where the set is mixed. */
  function lineText(line: NoteLine, skills: readonly NoteSkill[], named: boolean, marked: boolean) {
    const valueKey = line.fieldKey ?? line.statKey
    const description = plainText(line.description)
    let label: string | null
    let said = description
    if (valueKey) label = changeFieldLabel(valueKey, locale)
    else if (line.type === "HERO_ROLE_CHANGE") {
      label = t("Vai trò", "Role")
      const role = (line.roleCode && heroRoleLabels([line.roleCode], locale)[0]) || line.roleCode || ""
      said = line.added ? t(`Thêm ${role}`, `Added ${role}`) : t(`Bỏ ${role}`, `Removed ${role}`)
    } else if (line.type === "HERO_VISUAL_CHANGE") {
      label = t("Hình ảnh mới", "New artwork")
      const media = line.mediaRole ? MEDIA_NAMES[line.mediaRole] : undefined
      said = media ? t(...media) : said
    } else if (named) label = null
    else
      label =
        writtenForReaders(line.mechanicKey) ?? (line.type === "HERO_OTHER_CHANGE" ? null : t("Cơ chế", "Mechanic"))

    let values = ""
    if (valueKey && label) {
      const skill = skills.find((candidate) => candidate.skillKey && candidate.skillKey === line.skillKey)
      const rankSkill = line.skillKey
        ? { skillKey: line.skillKey, kind: skill?.kind ?? "ACTIVE", effects: skill?.effects }
        : undefined
      const read = readChangeValues(
        { oldValue: asText(line.oldValue), newValue: asText(line.newValue) },
        rankSkill,
        label,
        locale,
        fieldPolarity(valueKey),
      )
      values =
        read.view === "levels"
          ? `${read.table.rows.before.join(" / ")} → ${read.table.rows.after.join(" / ")}`
          : `${read.before} → ${read.after}`
    }
    const content = [said, values].filter(Boolean).join(" ")
    const sentence = label ? (content ? `${label}: ${content}` : label) : content
    const kind = marked && line.changeKind && line.changeKind !== "OTHER" ? line.changeKind : null
    return escapeHtml(kind ? `${sentence} (${changeShortWord(kind, changeKindTone(kind))})` : sentence)
  }

  /** A hero's changes, each ability's together under its name in kit order, the rest after them. */
  function heroLines(row: NoteRow, skills: readonly NoteSkill[]) {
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
    const overall = row.overallKind
    const marked = !overall || lines.some((line) => line.changeKind !== overall)
    return list(
      [...groups]
        .sort(([a], [b]) => kitOrder(a) - kitOrder(b))
        .flatMap(([key, rows]) => {
          const own = rows.map((line) => lineText(line, skills, !!key && !line.skillKey, marked))
          if (!key) return own
          const skill = skills.find((candidate) => candidate.skillKey === key)
          const title =
            [changeSkillLabel(key, locale), skill?.name].filter(Boolean).join(": ") || t("Kỹ năng", "Ability")
          return [`<strong>${escapeHtml(title)}</strong>${list(own)}`]
        }),
    )
  }

  const summaryOf = (row: NoteRow) => parseChangeSummary(row.summary).text
  const nameLink = (name: string, path: string | null | undefined) => (path ? link(path, name) : escapeHtml(name))
  const entryHeading = (name: string, kind: string | null | undefined, extra?: string) =>
    heading(
      level + 1,
      [name, extra && escapeHtml(extra), kind && escapeHtml(kindText(kind))].filter(Boolean).join(" — "),
    )

  const armoryOf = (tab: WarehouseTab, row: NoteRow) => {
    const id = row.subject?.id ?? row.spellId
    const entry = id ? links.entries.get(id) : undefined
    return {
      name: row.subject?.displayName || row.name || entry?.name || row.subject?.code || row.code || "",
      path: entry && entry.tab === tab ? warehousePath(tab, entry.code) : null,
    }
  }

  /** An armory entry's note, read into lines as the app reads it (item-change-lines.ts). */
  const armoryLines = (row: NoteRow) => {
    const lines = itemChangeLines(row.summary).map((line) => escapeHtml(line.text))
    return lines.length ? list(lines) : ""
  }

  const sections: string[] = []
  const fixes: string[] = []
  for (const { domain, section, ...rest } of NOTE_DOMAINS) {
    const rows = notes[domain] ?? []
    if (!rows.length) continue
    const title = t(...SECTIONS[section].name)
    if (domain === "HERO") {
      // Stats come as numbers; the app's readers take every value as text.
      const read = rows.map((row) => ({
        ...row,
        changes: row.changes?.map((line) => ({
          ...line,
          oldValue: asText(line.oldValue),
          newValue: asText(line.newValue),
        })),
      }))
      const split = splitHeroFixes(read)
      const heroes = split.main.map((row) => ({ row, hero: heroOf(row), summary: summaryOf(row) }))
      // Imported notes can carry one sentence for every hero; said once, it does not have to be read eight times.
      const shared =
        heroes.length > 1 && heroes.every((entry) => entry.summary === heroes[0].summary) ? heroes[0].summary : ""
      if (heroes.length)
        sections.push(
          heading(level, `${escapeHtml(title)} (${heroes.length})`) +
            paragraph(shared) +
            heroes
              .map(
                ({ row, hero, summary }) =>
                  entryHeading(
                    nameLink(hero.name, hero.path),
                    changeSetKind(row) ?? (row.introducesHero ? "RELEASE" : null),
                  ) +
                  (shared ? "" : paragraph(summary)) +
                  (row.reason?.text
                    ? paragraph(`${t("Lý do chỉnh sửa", "Why it changed")}: ${plainText(row.reason.text)}`)
                    : "") +
                  heroLines(row, hero.skills),
              )
              .join(""),
        )
      for (const row of split.fixes) {
        const hero = heroOf(row)
        fixes.push(
          entryHeading(nameLink(hero.name, hero.path), null) +
            (row.changes?.length
              ? heroLines({ ...row, overallKind: FIX_KIND }, hero.skills)
              : paragraph(summaryOf(row))),
        )
      }
      continue
    }
    const tab = "tab" in rest ? rest.tab : "items"
    const main = rows.filter((row) => !isCatalogFix(row))
    if (main.length)
      sections.push(
        heading(level, `${escapeHtml(title)} (${main.length})`) +
          main
            .map((row) => {
              const entry = armoryOf(tab, row)
              const lines = armoryLines(row)
              return (
                entryHeading(nameLink(entry.name, entry.path), changeKind(row)) + (lines || paragraph(summaryOf(row)))
              )
            })
            .join(""),
      )
    for (const row of rows.filter(isCatalogFix)) {
      const entry = armoryOf(tab, row)
      fixes.push(
        entryHeading(nameLink(entry.name, entry.path), null, title) + (armoryLines(row) || paragraph(summaryOf(row))),
      )
    }
  }
  if (fixes.length)
    sections.push(
      heading(level, `${escapeHtml(t("Sửa lỗi và tối ưu", "Fixes and optimisations"))} (${fixes.length})`) +
        paragraph(t("Lỗi đã sửa và phần chơi được làm mượt hơn.", "Bugs fixed and play made smoother.")) +
        fixes.join(""),
    )
  return sections.join("")
}
