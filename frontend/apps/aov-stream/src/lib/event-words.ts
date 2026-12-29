type Words = { en: string; vi: string }

/** The circuits known by a name of their own in each language. Every other keeps its one name. */
const CIRCUITS: Words[] = [{ en: "Arena of Glory", vi: "Đấu Trường Danh Vọng" }]
/** The short name of a circuit is one for every language, so its Vietnamese one is not written. */
const VIETNAMESE_SHORT = /(?<!\p{L})ĐTDV(?!\p{L})/gu
/** The seasons a circuit names its events after. */
const SEASONS: Words[] = [
  { en: "Spring", vi: "Mùa Xuân" },
  { en: "Summer", vi: "Mùa Hè" },
  { en: "Autumn", vi: "Mùa Thu" },
  { en: "Winter", vi: "Mùa Đông" },
]
/** The parts of an event, the longer names first. */
const PARTS: Words[] = [
  { en: "Promotion-Relegation Playoffs", vi: "Vòng thăng hạng" },
  { en: "Preseason Friendlies", vi: "Giao hữu trước mùa giải" },
  { en: "Relegation", vi: "Vòng trụ hạng" },
  { en: "Promotion", vi: "Vòng thăng hạng" },
]
const WORDS = [...CIRCUITS, ...SEASONS, ...PARTS]

/** Matches any of the words standing alone; `\b` does not know the letters of Vietnamese. */
const anyOf = (words: string[]) => new RegExp(String.raw`(?<![\p{L}\d])(?:${words.join("|")})(?![\p{L}\d])`, "giu")
const lookup = (from: keyof Words, to: keyof Words) => {
  const words = new Map(WORDS.map((word) => [word[from].toLowerCase(), word[to]]))
  const any = anyOf(WORDS.map((word) => word[from]))
  return (name: string) => name.replace(any, (word) => words.get(word.toLowerCase()) ?? word)
}
const toVietnamese = lookup("en", "vi")
const toEnglish = lookup("vi", "en")
const YEAR_FIRST = new RegExp(String.raw`\b(\d{4}) (${SEASONS.map(({ en }) => en).join("|")})\b`, "gi")

/**
 * A competition's name, whole or short, in the words of the reader. Each circuit names its events in its own language,
 * so one list held both. In Vietnamese the season comes ahead of the year ("RPL Winter 2026", never "RPL 2026 Winter").
 * Only what is shown goes through this: a tip, a search and a comparison keep the name as it is published.
 */
export function eventWords(published: string, locale: keyof Words) {
  const name = published.replace(VIETNAMESE_SHORT, "AOG")
  if (locale === "vi") return toVietnamese(name.replace(YEAR_FIRST, "$2 $1")).replace(/\bSeason (\d+)\b/g, "Mùa $1")
  return toEnglish(
    name
      .replace(/^Vòng thăng hạng (.+)$/, "$1 Promotion")
      .replace(/Vòng loại (.+)$/, "$1 Qualifier")
      .replace(/Vòng loại$/, "Qualifier"),
  ).replace(/(?<!\p{L})Mùa (\d+)\b/gu, "Season $1")
}

/** A name with how each language writes it, for a search to find it by any of them. */
export const everyWording = (name: string) => [...new Set([name, eventWords(name, "vi"), eventWords(name, "en")])]
