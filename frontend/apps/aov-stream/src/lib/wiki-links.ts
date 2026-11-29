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

/**
 * What a card can say of an entry from its description on the Wiki: the lines of stats an item opens with, and the
 * whole of the rest, paragraph by paragraph, each line split from the heading it opens with.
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
  const text = (opensWithStats ? rest : paragraphs).map((lines) => lines.map(splitHeading))
  return { stats: opensWithStats ? first! : [], text }
}

function splitHeading(line: string): EntryLine {
  const match = /^([^:.,;!?]{2,40}):\s+(\S.*)$/.exec(line)
  return match ? { label: match[1]!.trim(), body: match[2]! } : { label: null, body: line }
}
