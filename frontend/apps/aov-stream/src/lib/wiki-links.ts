import type { Reference } from "@aov/community-contracts"
import type { EntityKind } from "@aov/ui/lib/reference-kinds"
import { wikiEntryPath, wikiPageUrl, type WikiSlugKind, type WikiSlugLookup } from "@aov/ui/lib/wiki-routes"
import type { CatalogKind } from "./tournament-model.ts"

/** What the Wiki's own catalog calls each kind of the game's catalog. */
const WIKI_KINDS: Record<CatalogKind, EntityKind & WikiSlugKind> = {
  heroes: "hero",
  items: "item",
  enchantments: "enchantment",
  arcana: "arcana",
  spells: "spell",
}

/** The kind of a catalogue entry as the Wiki's list of names knows it. */
export const wikiKind = (kind: CatalogKind) => WIKI_KINDS[kind]

/**
 * The page of a hero, an item or another entry of the game on the Wiki, which is another site, in the reader's
 * language (ADR-039). With the slug index it is named by its slug; otherwise by its code, or its id without one, and
 * the Wiki moves the reader on. A form of a hero opens on the hero that holds it.
 */
export function wikiEntryUrl(
  wikiUrl: string,
  kind: CatalogKind,
  entry: Pick<Reference, "id" | "code">,
  locale: string,
  lookup?: WikiSlugLookup,
) {
  const key = entry.code?.trim() || entry.id
  return wikiPageUrl(wikiUrl, wikiEntryPath(WIKI_KINDS[kind], key), locale, lookup)
}

/** A line of a description, with the heading it opens with before its colon (an active or a passive), if any. */
export type EntryLine = { label: string | null; body: string }

/** A stat an item gives: the amount, such as "+300" or "+10%", apart from what it adds to; no amount where none leads. */
export type EntryStat = { amount: string | null; name: string }

/** The heading of the line that says how long the entry waits between uses. */
const COOLDOWN = /^(?:hồi chiêu|thời gian hồi chiêu|cooldown)$/i

/**
 * What a card can say of an entry from its description on the Wiki: the lines of stats an item opens with, how long it
 * waits between uses, and the whole of the rest, paragraph by paragraph, each line split from the heading it opens
 * with. The wait is a line of its own in the description; the card shows it apart, beside the name.
 */
export function describeEntry(description: string | null | undefined) {
  const paragraphs = (description ?? "")
    .replace(/<[^<>]*>/g, "")
    .split(/\n\s*\n/)
    .map((paragraph) =>
      paragraph
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    )
    .filter((lines) => lines.length > 0)
  const statLike = (line: string) => /^[+\-−]\s?\d/.test(line)
  const [first, ...rest] = paragraphs
  const opensWithStats = !!first?.every(statLike)
  const lines = (opensWithStats ? rest : paragraphs).map((paragraph) => paragraph.map(splitHeading))
  const wait = lines.flat().find(({ label }) => label != null && COOLDOWN.test(label))
  return {
    stats: opensWithStats ? first!.map(splitStat) : [],
    cooldown: wait ? wait.body.replace(/\.$/, "") : null,
    text: lines
      .map((paragraph) => paragraph.filter((line) => line !== wait))
      .filter((paragraph) => paragraph.length > 0),
  }
}

function splitStat(line: string): EntryStat {
  const match = /^([+\-−]\s?\d[\d.,]*\s?%?)\s+(\S.*)$/.exec(line)
  return match ? { amount: match[1]!.replace(/\s/g, ""), name: match[2]! } : { amount: null, name: line }
}

function splitHeading(line: string): EntryLine {
  const match = /^([^:.,;!?]{2,40}):\s+(\S.*)$/.exec(line)
  return match ? { label: match[1]!.trim(), body: match[2]! } : { label: null, body: line }
}
