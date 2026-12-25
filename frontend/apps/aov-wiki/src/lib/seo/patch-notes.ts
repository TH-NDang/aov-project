import { changeKindLabel, changeKindTone } from "@aov/ui/lib/change-kinds"
import { localeText } from "@aov/ui/lib/locale-text"
import { changeShortWord } from "../change-short-word.ts"
import { heroFormPath } from "../hero-forms.ts"
import { itemChangeLines } from "../item-change-lines.ts"
import { FIX_KIND, isCatalogFix, splitHeroFixes } from "../patch-fixes.ts"
import { heroNoteGroups, textValues, type NoteRow, type NoteSkill, type ReadLine } from "../patch-note-lines.ts"
import { changeKind } from "../published-change-subjects.ts"
import { warehousePath } from "../wiki-catalog.ts"
import { changeSetKind, parseChangeSummary } from "../wiki-change-format.ts"
import { patchRelease, plainText, SECTIONS, type PatchLike, type WarehouseTab } from "./page-meta.ts"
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

/** What one patch changed, by domain; a domain left out changed nothing or was not read. */
export type PatchNotes = Partial<Record<NoteDomain, readonly NoteRow[]>>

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
  function lineHtml({ label, said, values, kind }: ReadLine) {
    const pair =
      values &&
      (values.view === "levels"
        ? `${values.table.rows.before.join(" / ")} → ${values.table.rows.after.join(" / ")}`
        : `${values.before} → ${values.after}`)
    const content = [said, pair].filter(Boolean).join(" ")
    const sentence = label ? (content ? `${label}: ${content}` : label) : content
    return escapeHtml(kind ? `${sentence} (${changeShortWord(kind, changeKindTone(kind))})` : sentence)
  }

  /** A hero's changes, each ability's together under its name in kit order, the rest after them. */
  const heroLines = (row: NoteRow, skills: readonly NoteSkill[]) =>
    list(
      heroNoteGroups(row, skills, locale).flatMap(({ title, lines }) => {
        const own = lines.map(lineHtml)
        return title ? [`<strong>${escapeHtml(title)}</strong>${list(own)}`] : own
      }),
    )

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
      const split = splitHeroFixes(rows.map(textValues))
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
