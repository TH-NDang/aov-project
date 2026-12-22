/**
 * The order the hero list can offer beside the names, such as the heroes with most skins first, and the reader's
 * choice of it, kept in this browser only. A convenience: where storage is missing or refused, the list opens by name.
 */
const KEY = "wiki-hero-list-ranked"

/** Whether the reader last chose the ranked order on the page that offers it under `page`. */
export function readRankedOrder(page: string): boolean {
  try {
    return window.localStorage.getItem(`${KEY}:${page}`) === "1"
  } catch {
    return false
  }
}

export function rememberRankedOrder(page: string, ranked: boolean) {
  try {
    if (ranked) window.localStorage.setItem(`${KEY}:${page}`, "1")
    else window.localStorage.removeItem(`${KEY}:${page}`)
  } catch {
    // Storage refused: the choice lasts while the list is open.
  }
}

/**
 * The heroes with a count, highest first and the same count by name, then the heroes with none, by name: those close
 * the list in a group of their own, so a hero with nothing yet is still there to be picked.
 */
export function rankedHeroes<Hero extends { name: string }>(
  heroes: readonly Hero[],
  count: (hero: Hero) => number,
  locale: string,
) {
  const collator = new Intl.Collator(locale, { sensitivity: "base", numeric: true })
  const byName = (a: Hero, b: Hero) => collator.compare(a.name, b.name)
  const ranked = heroes.filter((hero) => count(hero) > 0).sort((a, b) => count(b) - count(a) || byName(a, b))
  const none = heroes.filter((hero) => count(hero) <= 0).sort(byName)
  return { ranked, none }
}

/**
 * The hero each form belongs to, by the form's code and any code it had before. A hero such as Flowborn has no skin of
 * its own: each of its forms holds its skins, so a list of heroes counts those under the hero that holds them.
 */
export function formHolders(
  heroes: readonly { code: string; forms?: readonly { code: string; formerCodes?: readonly string[] }[] }[],
) {
  return new Map(
    heroes.flatMap((hero) =>
      (hero.forms ?? []).flatMap((form) =>
        [form.code, ...(form.formerCodes ?? [])].map((code) => [code, hero.code] as const),
      ),
    ),
  )
}
