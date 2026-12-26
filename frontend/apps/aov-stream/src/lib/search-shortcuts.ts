import type { EntityReference } from "@aov/ui/lib/entity-rich-text"
import { wikiEntryPath } from "@aov/ui/lib/wiki-routes"
import { matchRank, NO_MATCH, searchKey } from "./search-model.ts"
import { asksTheWiki, searchShortcut, wikiSearchPath, type ShortcutKind } from "./search-vocabulary.ts"

/**
 * Where a search may take the reader besides its results: a page of Stream its words ask for, the page of a hero on the
 * Wiki, or the Wiki's own search for words about the game. `wiki` is the Wiki's address without its language.
 */
export type SearchShortcutTarget =
  | { kind: ShortcutKind; to: string; rest: string }
  | { kind: "HERO"; wiki: string; name: string }
  | { kind: "WIKI"; wiki: string; search: string }

/** The hero a search names: one whose name it is or starts, or whose name stands whole among words about the game. */
export function heroOf(entities: readonly EntityReference[], search: string, locale: string) {
  const key = searchKey(search)
  if (key.length < 3) return null
  let best: { entity: EntityReference; score: number } | null = null
  for (const entity of entities) {
    if (entity.kind !== "hero") continue
    const names = entity.translations.flatMap((name) => [name.name, ...name.aliases, ...(name.shortNames ?? [])])
    const rank = matchRank(names, search)
    const named = names.some((name) => {
      const word = searchKey(name)
      return word.length >= 3 && ` ${key} `.includes(` ${word} `)
    })
    const score = rank <= 1 ? rank : named ? 2 : NO_MATCH
    if (score < (best?.score ?? NO_MATCH)) best = { entity, score }
  }
  if (!best) return null
  const { entity } = best
  const translation =
    entity.translations.find((name) => name.locale === locale) ??
    entity.translations.find((name) => locale.startsWith(name.locale.slice(0, 2))) ??
    entity.translations[0]
  return { id: entity.id, name: translation?.name || entity.id }
}

/**
 * What a search offers before its results, in this order: the page of Stream its words ask for, the hero it names,
 * and the Wiki's search where its words are about the game or name a hero.
 */
export function searchShortcuts(
  search: string,
  heroes: readonly EntityReference[],
  locale: string,
): SearchShortcutTarget[] {
  const shortcuts: SearchShortcutTarget[] = []
  const page = searchShortcut(search)
  if (page) shortcuts.push(page)
  const hero = heroOf(heroes, search, locale)
  if (hero) shortcuts.push({ kind: "HERO", wiki: wikiEntryPath("hero", hero.id), name: hero.name })
  if (asksTheWiki(search) || (hero && searchKey(search) !== searchKey(hero.name)))
    shortcuts.push({ kind: "WIKI", wiki: wikiSearchPath(search), search: search.trim() })
  return shortcuts
}
