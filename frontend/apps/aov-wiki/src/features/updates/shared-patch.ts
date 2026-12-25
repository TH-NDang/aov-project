/**
 * What the link of a patch, of one part of it or of one entry says of itself, and what its picture shows (ADR-087). The
 * app's share panel, the static pages and the share service (scripts/share) all read it here, so the preview in a chat
 * is the one the panel showed.
 */
import { changeKindLabel, changeKindRank } from "@aov/ui/lib/change-kinds"
import { localeText } from "@aov/ui/lib/locale-text"
import { changeShortWord, changeTagOf } from "../../lib/change-short-word.ts"
import { itemChangeLines } from "../../lib/item-change-lines.ts"
import {
  PATCH_ENTRY_PARTS,
  PATCH_PART_NAMES,
  patchPath,
  type PatchEntryPart,
  type PatchPart,
  type PatchPlace,
} from "../../lib/patch-address.ts"
import { isCatalogFix, FIX_KIND, splitHeroFixes } from "../../lib/patch-fixes.ts"
import { heroNoteGroups, textValues, type NoteRow, type NoteSkill, type ReadLine } from "../../lib/patch-note-lines.ts"
import { changedCode, changedNames, entryNamer, type NamedEntry, type PatchPlaces } from "../../lib/patch-places.ts"
import { changedHeroArt, changeKind } from "../../lib/published-change-subjects.ts"
import { drawnStamp, type EntryCardSource } from "../../lib/share-cards.ts"
import {
  clampDescription,
  patchDayText,
  patchMeta,
  patchPicture,
  patchRelease,
  plainText,
  SITE_NAME,
  testServerMeta,
  type MediaLike,
  type PageMeta,
  type PatchLike,
} from "../../lib/seo/page-meta.ts"
import type { NoteDomain, PatchNotes } from "../../lib/seo/patch-notes.ts"
import { changeSetKind, parseChangeSummary } from "../../lib/wiki-change-format.ts"
import { toldChanges } from "./told-changes.ts"

/** Something a patch changed or fixed, as its previews show it. */
export interface SharedChange extends NamedEntry {
  name: string
  kind: string
  /** A hero's face, or the icon of an armory entry. */
  image?: string
  /** A hero's portrait. */
  art?: string
  row: NoteRow
}

export interface SharedPatch extends PatchPlaces {
  patch: PatchLike
  onTest: boolean
  entries: readonly SharedChange[]
  fixes: readonly SharedChange[]
}

/** What the catalog of a language knows of the subject of a change. */
export type KnownSubject = Pick<SharedChange, "image" | "art"> & { name?: string }

interface KnownHero {
  id: string
  name: string
  head?: MediaLike | null
  portrait?: MediaLike | null
}

/** Finds the subject of a change among the heroes, their forms (ADR-024) and the armory of a language. */
export function knownSubjects(
  heroes: readonly (KnownHero & { forms?: readonly KnownHero[] | null })[],
  armory: readonly (Pick<EntryCardSource, "media"> & { id: string; content: { iconAssetId: string | null } })[],
) {
  const known = new Map<string, KnownSubject>()
  const learn = ({ id, name, head, portrait }: KnownHero) => {
    const art = portrait?.currentVersion?.url
    known.set(id, { name, image: head?.currentVersion?.url ?? art, art })
  }
  for (const hero of heroes) {
    // The pictures of a hero with forms are one form's, so what the forms share has none.
    if (hero.forms?.length) known.set(hero.id, { name: hero.name })
    else learn(hero)
    hero.forms?.forEach(learn)
  }
  for (const { id, content, media } of armory)
    known.set(id, { image: (content.iconAssetId && media?.[content.iconAssetId]?.currentVersion?.url) || undefined })
  return (row: NoteRow) => known.get(row.heroId ?? row.subject?.id ?? row.spellId ?? "")
}

const DOMAINS: Record<PatchEntryPart, NoteDomain> = {
  hero: "HERO",
  item: "ITEM",
  enchantment: "ENCHANTMENT",
  arcana: "ARCANA",
  spell: "SPELL",
}

const titleCase = (code: string) => code.charAt(0).toUpperCase() + code.slice(1)

/** Reads the notes of a patch as the public API sends them, in the order its page shows them. */
export function readSharedPatch(
  patch: PatchLike,
  notes: PatchNotes,
  known: (row: NoteRow) => KnownSubject | undefined,
  { onTest = false, videos = false }: { onTest?: boolean; videos?: boolean } = {},
): SharedPatch {
  const nameOf = entryNamer()
  const read = (part: PatchEntryPart, row: NoteRow, index: number, fixed: boolean): SharedChange => {
    const subject = known(row)
    const code = changedCode(row) ?? String(index)
    const own = part === "hero" ? changedHeroArt(row) : undefined
    return {
      part,
      entry: nameOf(fixed ? "fixes" : part, code),
      names: changedNames(row),
      name: row.subject?.displayName || subject?.name || row.name || titleCase(code),
      kind: fixed ? FIX_KIND : ((part === "hero" ? changeSetKind(row) : changeKind(row)) ?? "UPDATED"),
      image: subject?.image ?? own?.image ?? row.subject?.icon?.currentVersion?.url,
      art: subject?.art ?? own?.portrait,
      row,
    }
  }
  const entries: SharedChange[] = []
  const fixes: SharedChange[] = []
  for (const part of PATCH_ENTRY_PARTS) {
    const rows = notes[DOMAINS[part]] ?? []
    const split =
      part === "hero"
        ? splitHeroFixes(rows.map(textValues))
        : { main: rows.filter((row) => !isCatalogFix(row)), fixes: rows.filter(isCatalogFix) }
    entries.push(...split.main.map((row, index) => read(part, row, index, false)))
    fixes.push(...split.fixes.map((row, index) => read(part, row, index, true)))
  }
  const parts = [
    ...PATCH_ENTRY_PARTS.filter((part) => entries.some((entry) => entry.part === part)),
    ...(fixes.length ? (["fixes"] as const) : []),
    ...(videos ? (["video"] as const) : []),
  ]
  return { patch, onTest, parts, entries, fixes }
}

/** One change of an entry as a preview has room for it. */
export interface SharedLine {
  /** The ability it belongs to, for a hero. */
  about?: string
  label?: string
  said?: string
  before?: string
  after?: string
}

/** A row of values by level, short enough for one line: the first and the last one. */
const levels = (cells: readonly string[]) =>
  new Set(cells).size === 1 ? cells[0]! : cells.length > 2 ? `${cells[0]}–${cells.at(-1)}` : cells.join(" / ")

function heroLine(about: string | null, { label, said, values }: ReadLine): SharedLine {
  const pair =
    values?.view === "levels"
      ? { before: levels(values.table.rows.before), after: levels(values.table.rows.after) }
      : values && { before: values.before, after: values.after }
  return { about: about ?? undefined, label: label ?? undefined, said: said || undefined, ...pair }
}

/** What changed in an entry, line by line; a hero's `skills` name its abilities and read their values. */
export function sharedLines({ part, row }: SharedChange, skills: readonly NoteSkill[], locale: string): SharedLine[] {
  const t = localeText(locale)
  const summary = parseChangeSummary(row.summary).text
  const lines =
    part === "hero"
      ? heroNoteGroups(textValues(row), skills, locale).flatMap((group) =>
          group.lines.map((line) => heroLine(group.title, line)),
        )
      : itemChangeLines(row.summary).map((line): SharedLine => {
          if (line.kind === "stat") return { label: line.label, before: line.before, after: line.after }
          if (line.kind === "gain" || line.kind === "loss") {
            const sign = line.kind === "gain" ? "+" : "−"
            return { label: line.label, after: `${sign}${line.amount.replace(/^[+−-]/, "")}` }
          }
          if (line.kind === "recipe") return { label: t("Công thức", "Recipe"), said: line.parts.join(" + ") }
          return { said: line.text }
        })
  return lines.length ? lines : summary ? [{ said: summary }] : []
}

/** A line in words: "Ability 2: Magic damage 100 → 180". */
function lineWords({ about, label, said, before, after }: SharedLine) {
  const values = before !== undefined ? `${before} → ${after}` : after
  const words = [label, said, values].filter(Boolean).join(" ")
  return about ? `${about.replace(": ", " ")}: ${words}` : words
}

/** The entries by what the patch did to them, under the short word for it, in the order readers look for. */
function byKind(entries: readonly SharedChange[], locale: string) {
  const groups = new Map<string, { kind: string; word: string; entries: SharedChange[] }>()
  for (const entry of [...entries].sort((a, b) => changeKindRank(a.kind) - changeKindRank(b.kind))) {
    const tag = changeTagOf(entry.kind)
    const group = groups.get(tag) ?? { kind: entry.kind, word: changeShortWord(entry.kind, locale), entries: [] }
    group.entries.push(entry)
    groups.set(tag, group)
  }
  return [...groups.values()]
}

const PART_HEADINGS: Record<PatchPart, readonly [vietnamese: string, english: string]> = {
  hero: ["Tướng thay đổi", "Hero changes"],
  item: ["Trang bị thay đổi", "Equipment changes"],
  enchantment: ["Phù hiệu thay đổi", "Enchantment changes"],
  arcana: ["Ngọc thay đổi", "Arcana changes"],
  spell: ["Phụ trợ thay đổi", "Talent changes"],
  fixes: ["Sửa lỗi và tối ưu", "Fixes and optimisations"],
  video: ["Video", "Videos"],
}

const entriesOf = ({ entries, fixes }: SharedPatch, part: PatchPart) =>
  part === "fixes" ? fixes : entries.filter((entry) => entry.part === part)

/** The entry a place names; a place of a part, or of the whole patch, names none. */
export const sharedEntry = (shared: SharedPatch, place: PatchPlace | null) =>
  place?.entry === undefined
    ? undefined
    : entriesOf(shared, place.part).find((candidate) => candidate.entry === place.entry)

const patchTitle = (patch: PatchLike) => plainText(patch.title) || patch.code

/** Everything a card shows; its stamp changes with any of it. */
export interface PatchCard {
  look: "patch" | "part" | "entry"
  /** How the entries stand on the card; each part has a way of its own (scripts/share/patch-scenes.mts). */
  scene: "hand" | "slices" | "loot" | "orbits" | "comb" | "slope"
  /** What the card is part of: the patch's name, or for the patch itself what kind of page it is. */
  over: string
  title: string
  day?: string
  /** What the patch did to the entry. */
  kind?: { kind: string; label: string }
  /** How many entries each kind of change has, for a part. */
  tallies: { kind: string; word: string; count: number }[]
  /** How many entries each part has, for the whole patch. */
  counts: { label: string; count: number }[]
  /** Entries as pictures, those a reader looks for first in front. */
  faces: { part: PatchEntryPart; name: string; kind: string; word: string; image?: string; art?: string }[]
  lines: SharedLine[]
}

const SCENES: Record<PatchPart, PatchCard["scene"]> = {
  hero: "slices",
  item: "loot",
  enchantment: "orbits",
  arcana: "comb",
  spell: "slope",
  fixes: "loot",
  video: "hand",
}

export function patchCard(
  shared: SharedPatch,
  place: PatchPlace | null,
  locale: string,
  lines: readonly SharedLine[] = [],
): PatchCard {
  const t = localeText(locale)
  const { patch, onTest } = shared
  const release = patchRelease(patch)
  const day = release ? patchDayText(release.day, locale) : undefined
  const face = ({ part, name, kind, image, art }: SharedChange) => ({
    part,
    name,
    kind,
    word: changeShortWord(kind, locale),
    image,
    art,
  })
  const entry = sharedEntry(shared, place)
  if (entry)
    return {
      look: "entry",
      scene: SCENES[entry.part],
      over: patchTitle(patch),
      title: entry.name,
      day,
      kind: { kind: entry.kind, label: changeKindLabel(entry.kind, locale) },
      tallies: [],
      counts: [],
      faces: [face(entry)],
      lines: [...lines],
    }
  if (place && place.part !== "video") {
    const groups = byKind(entriesOf(shared, place.part), locale)
    return {
      look: "part",
      // Slices need heroes to fill the card.
      scene: place.part === "hero" && groups.flatMap((group) => group.entries).length < 4 ? "hand" : SCENES[place.part],
      over: patchTitle(patch),
      title: t(...PART_HEADINGS[place.part]),
      day,
      tallies: groups.map(({ kind, word, entries }) => ({ kind, word, count: entries.length })),
      counts: [],
      faces: groups.flatMap((group) => group.entries.map(face)),
      lines: [],
    }
  }
  // The heroes lead a patch; one that changed none is told by the part that has the most to show.
  const led = shared.parts.find((part) => part !== "video")
  return {
    look: "patch",
    scene: led && led !== "hero" ? SCENES[led] : "hand",
    over: onTest ? t("Máy chủ thử nghiệm", "Test server") : t("Ghi chú cập nhật", "Patch notes"),
    title: patchTitle(patch),
    day,
    tallies: [],
    counts: shared.parts
      .filter((part) => part !== "video")
      .map((part) => ({ label: t(...PATCH_PART_NAMES[part]), count: entriesOf(shared, part).length })),
    faces: led ? byKind(entriesOf(shared, led), locale).flatMap((group) => group.entries.map(face)) : [],
    lines: [],
  }
}

/** What a patch did as a whole, for a page whose patch has no summary of its own. */
export const toldPatch = ({ entries, fixes }: Pick<SharedPatch, "entries" | "fixes">, locale: string) =>
  toldChanges(entries.length ? entries : fixes, locale)

/** The editors' own line on a hero, which says in words what the numbers after it do; an item's is its numbers. */
function summaryOf({ part, row }: SharedChange) {
  const said =
    part === "hero"
      ? parseChangeSummary(row.summary)
          .text.replace(/\s+/g, " ")
          .replace(/[.\s]+$/, "")
      : ""
  return said ? [said] : []
}

/**
 * The head of a link into the patch notes. `card` is what its picture shows, in the language pictures are drawn in; a
 * caller that does not know the notes as the service does leaves it out.
 */
export function sharedPatchMeta(
  shared: SharedPatch,
  place: PatchPlace | null,
  locale: string,
  { lines = [], card }: { lines?: readonly SharedLine[]; card?: PatchCard } = {},
): PageMeta {
  const t = localeText(locale)
  const { patch, onTest } = shared
  const page = onTest ? testServerMeta(locale) : patchMeta({ ...patch, told: toldPatch(shared, locale) }, locale)
  const name = patchTitle(patch)
  const entry = sharedEntry(shared, place)
  const heading = place
    ? `${entry ? entry.name : t(...PART_HEADINGS[place.part])} — ${name}`
    : onTest
      ? `${name} — ${page.heading}`
      : page.heading
  const picture = patchPicture(patch.code, place, heading, locale, card && drawnStamp(card))
  // The address of a patch as a whole is a page of its own, whose words are written ahead.
  if (!place && !onTest) return { ...page, card: picture }
  const about = entry
    ? [changeKindLabel(entry.kind, locale), ...summaryOf(entry), ...lines.map(lineWords)].join(". ")
    : toldChanges(place && place.part !== "video" ? entriesOf(shared, place.part) : shared.entries, locale)
  return {
    ...page,
    title: `${heading} | ${SITE_NAME}`,
    heading,
    description: about ? clampDescription(about) : page.description,
    path: patchPath({ code: patch.code, onTest }, place),
    card: picture,
  }
}
