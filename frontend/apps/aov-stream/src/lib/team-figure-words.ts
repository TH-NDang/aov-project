import type { Place } from "./peer-places.ts"
import type { Told } from "./score-words.ts"
import { gamesText } from "./feed-words.ts"
import { teamValue, type TeamFigure, type TeamSums } from "./team-figures.ts"

type Say = (vi: string, en: string) => string
type Words = readonly [string, string]

/**
 * How each figure of a team is called: `name` round the chart, where further out is always better, `head` over a column
 * of its figures, and what the figure is out of.
 */
const FIGURE_WORDS: Record<TeamFigure, { name: Words; head: Words; unit: Words }> = {
  lead: { name: ["Hơn vàng", "Gold lead"], head: ["Hơn vàng", "Gold lead"], unit: ["mỗi ván", "a game"] },
  kills: { name: ["Hạ gục", "Kills"], head: ["Hạ gục", "Kills"], unit: ["mỗi ván", "a game"] },
  monsters: {
    name: ["Rồng, Tà thần", "Dragons, Slayers"],
    head: ["Rồng, Tà thần", "Dragons, Slayers"],
    unit: ["phần giành được", "share taken"],
  },
  towers: { name: ["Phá trụ", "Towers"], head: ["Phá trụ", "Towers"], unit: ["mỗi ván", "a game"] },
  given: { name: ["Ít bị hạ", "Few deaths"], head: ["Bị hạ", "Deaths"], unit: ["lần mỗi ván", "a game"] },
  gold: { name: ["Vàng", "Gold"], head: ["Vàng/phút", "Gold/min"], unit: ["cả đội", "whole team"] },
}

export const figureName = (figure: TeamFigure, text: Say) => text(...FIGURE_WORDS[figure].name)
export const figureHead = (figure: TeamFigure, text: Say) => text(...FIGURE_WORDS[figure].head)
export const figureUnit = (figure: TeamFigure, text: Say) => text(...FIGURE_WORDS[figure].unit)

/** What each figure counts, for the head of its column and the order it gives. */
const COUNTS: Record<TeamFigure, Words> = {
  lead: ["Vàng hơn đối thủ khi hết ván, trung bình mỗi ván", "Gold ahead as a game ends, on average"],
  kills: ["Số hạ gục trung bình mỗi ván", "Kills in an average game"],
  monsters: ["Phần Rồng và Tà thần đội lấy được", "The share of the dragons and Dark Slayers taken"],
  towers: ["Số trụ phá được trung bình mỗi ván", "Towers taken in an average game"],
  given: ["Số lần bị hạ trung bình mỗi ván, ít nhất trước", "Deaths in an average game, fewest first"],
  gold: ["Vàng cả đội kiếm được mỗi phút", "Gold the team earns in a minute"],
}
export const figureCounts = (figure: TeamFigure, text: Say) => text(...COUNTS[figure])

/** A figure as it is written, a dash where no game tells it; a lead says which way it goes. */
export function teamFigure(figure: TeamFigure, value: number | null, languageTag: string): string {
  if (value == null) return "–"
  if (figure === "monsters") return value.toLocaleString(languageTag, { style: "percent", maximumFractionDigits: 0 })
  if (figure === "lead")
    return Math.round(value).toLocaleString(languageTag, { signDisplay: "exceptZero" }).replace("-", "−")
  if (figure === "gold") return Math.round(value).toLocaleString(languageTag)
  return value.toLocaleString(languageTag, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

/** What a figure of a team means and how it comes from the counts; `games` are those it played. */
export function teamTold(
  sums: TeamSums,
  figure: TeamFigure,
  games: number,
  text: Say,
  languageTag: string,
): Told | null {
  const value = teamValue(sums, figure)
  if (value == null) return null
  const { sum, over, games: read } = sums[figure]
  const said = teamFigure(figure, value, languageTag).replace(/^[+−]/, "")
  const number = (count: number) => Math.abs(count).toLocaleString(languageTag)
  const out =
    gamesText(read, text, languageTag) + (read < games ? text(" có số cuối ván", " with end of game numbers") : "")
  switch (figure) {
    case "lead":
      return value === 0
        ? { label: text("Bằng vàng đối thủ", "Level in gold"), line: out }
        : {
            label:
              value > 0
                ? text(`Trung bình hơn đối thủ ${said} vàng`, `${said} gold ahead in an average game`)
                : text(`Trung bình kém đối thủ ${said} vàng`, `${said} gold behind in an average game`),
            line: text(`Tổng chênh ${number(sum)} vàng ÷ ${out}`, `${number(sum)} gold in all ÷ ${out}`),
          }
    case "kills":
      return {
        label: text(`Trung bình hạ gục ${said} mỗi ván`, `${said} kills in an average game`),
        line: `${number(sum)} ${text("hạ gục", "kills")} ÷ ${out}`,
      }
    case "given":
      return {
        label: text(`Trung bình bị hạ ${said} lần mỗi ván`, `${said} deaths in an average game`),
        line: `${number(sum)} ${text("hạ gục của đối thủ", "kills of the opponents")} ÷ ${out}`,
      }
    case "towers":
      return {
        label: text(`Trung bình phá ${said} trụ mỗi ván`, `${said} towers in an average game`),
        line: `${number(sum)} ${text("trụ", "towers")} ÷ ${out}`,
      }
    case "monsters":
      return {
        label: text(`Lấy được ${said} số Rồng và Tà thần`, `Took ${said} of the dragons and Dark Slayers`),
        line: text(`${number(sum)} trong ${number(over)} con, ${out}`, `${number(sum)} of ${number(over)}, in ${out}`),
      }
    case "gold":
      return {
        label: text(`Cả đội kiếm ${said} vàng mỗi phút`, `The team earns ${said} gold a minute`),
        line: text(
          `${number(sum)} vàng ÷ ${number(Math.round(over / 60))} phút`,
          `${number(sum)} gold ÷ ${number(Math.round(over / 60))} minutes`,
        ),
      }
  }
}

/** A place among the teams of a competition: "No. 2 of 16 teams". */
export const teamPlaceText = ({ rank, of }: Place, text: Say) =>
  text(`Hạng ${rank} trong ${of} đội`, `No. ${rank} of ${of} teams`)
