import { kdaRatio, perGame, type Scored } from "./end-stats.ts"
import { gamesText } from "./feed-words.ts"

type Say = (vi: string, en: string) => string

/** What the KDA is, in the words that stand under kills, deaths and assists. */
export const kdaRule = (text: Say) => text("(hạ gục + hỗ trợ) ÷ chết", "(kills + assists) ÷ deaths")

const tenths = (value: number, languageTag: string) =>
  value.toLocaleString(languageTag, { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/**
 * What the KDA of some games says: `label` is what the number means and `line` how it comes from the counts, so a reader
 * can work it out again. Empty while no game knows the counts.
 */
export function kdaTold(numbers: Scored, text: Say, languageTag: string): { label: string; line: string } | null {
  const ratio = kdaRatio(numbers)
  if (ratio == null) return null
  const count = (value: number) => value.toLocaleString(languageTag)
  const [kills, deaths, assists] = [count(numbers.kills), count(numbers.deaths), count(numbers.assists)]
  const sum = text(
    `(${kills} hạ gục + ${assists} hỗ trợ)`,
    `(${kills} ${numbers.kills === 1 ? "kill" : "kills"} + ${assists} ${numbers.assists === 1 ? "assist" : "assists"})`,
  )
  const games = gamesText(numbers.scored, text, languageTag)
  const over = numbers.scored > 1 ? text(`, trong ${games}`, `, in ${games}`) : ""
  if (!numbers.deaths)
    return {
      label: text("Không chết lần nào, nên tính như chết 1 lần", "Not one death, which counts as one"),
      line: `${sum} ÷ 1${over}`,
    }
  const share = tenths(ratio, languageTag)
  return {
    label: text(`Mỗi lần chết góp được ${share} hạ gục hoặc hỗ trợ`, `${share} kills or assists for every death`),
    line: `${sum} ÷ ${text(`${deaths} lần chết`, `${deaths} ${numbers.deaths === 1 ? "death" : "deaths"}`)}${over}`,
  }
}

export type ScorePart = { key: "kills" | "deaths" | "assists"; name: string; value: string; tip: string }

/** Kills, deaths and assists per game, each with its own name and the count it is an average of. */
export function scoreParts(numbers: Scored, text: Say, languageTag: string): ScorePart[] {
  const games = gamesText(numbers.scored, text, languageTag)
  const part = (key: ScorePart["key"], name: string, counted: string): ScorePart => ({
    key,
    name,
    value: tenths(perGame(numbers[key], numbers.scored) ?? 0, languageTag),
    tip: text(
      `${numbers[key].toLocaleString(languageTag)} ${counted} trong ${games} có số cuối ván`,
      `${numbers[key].toLocaleString(languageTag)} ${counted} in the ${games} with end of game numbers`,
    ),
  })
  return [
    part("kills", text("hạ gục / ván", "kills / game"), text("hạ gục", "kills")),
    part("deaths", text("chết / ván", "deaths / game"), text("lần chết", "deaths")),
    part("assists", text("hỗ trợ / ván", "assists / game"), text("hỗ trợ", "assists")),
  ]
}
