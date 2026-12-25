/** What one language calls a hero, as `GET /hero-names` gives it (ADR-082). */
export interface HeroName {
  locale: string
  name: string
  /** Other names in the same language, the best known first: a former name such as "Batman" of Kaine, or a short one. */
  aliases: readonly string[]
}

export interface HeroNameIndex {
  region: string
  heroes: { heroId: string; names: readonly HeroName[] }[]
}

/** The names a hero has besides the one a page is written under. */
export interface OtherHeroNames {
  /** What readers of the page's language also call the hero. */
  known: readonly string[]
  /** The names the game gives the hero in other markets, each once. */
  elsewhere: readonly { locale: string; market: string; name: string }[]
}

/** The market whose game writes heroes in a language; English is the international client's. */
const MARKET_OF: Record<string, string> = {
  "vi-VN": "VN",
  "en-US": "GLOBAL",
  "zh-TW": "TW",
  "th-TH": "TH",
  "id-ID": "ID",
}
const MARKET_ORDER = Object.keys(MARKET_OF)

/** Two spellings of one name, such as D'Arcy and D’Arcy or WuKong and Wukong, are not two names. */
const folded = (name: string) =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/gi, "d")
    .replace(/[^\p{L}\p{N}]/gu, "")
    .toLowerCase()

/** The other names of a hero for a page that calls it `shown` in `locale`, or nothing when every market says the same. */
export function otherHeroNames(
  names: readonly HeroName[] | undefined,
  shown: string,
  locale: string,
): OtherHeroNames | undefined {
  const said = new Set([folded(shown)])
  const isNew = (name: string) => {
    const key = folded(name)
    if (!key || said.has(key)) return false
    said.add(key)
    return true
  }

  const known = (names?.find((name) => name.locale === locale)?.aliases ?? []).filter(isNew)
  const elsewhere = MARKET_ORDER.flatMap((language) => {
    const name = language === locale ? undefined : names?.find((candidate) => candidate.locale === language)?.name
    return name && isNew(name) ? [{ locale: language, market: MARKET_OF[language], name }] : []
  })
  return known.length || elsewhere.length ? { known, elsewhere } : undefined
}

/** Every name in one list, for search engines and for finding the hero. */
export const everyOtherName = (names: OtherHeroNames | undefined) =>
  names ? [...names.known, ...names.elsewhere.map(({ name }) => name)] : []
