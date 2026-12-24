import type { Place } from "./peer-places.ts"
import type { Told } from "./score-words.ts"
import { gamesText } from "./feed-words.ts"
import { placeText } from "./lane-field-words.ts"
import { isNeutral, isOfSide, teamValue, type TeamFigure, type TeamMember, type TeamSums } from "./team-figures.ts"
import { clock } from "./tournament-model.ts"

type Say = (vi: string, en: string) => string
type Words = readonly [string, string]

/**
 * How each figure of a team is called: `name` round the chart, where further out is always better, `head` over a column
 * of its figures, and what the figure is out of, where the name does not say it.
 */
const FIGURE_WORDS: Record<TeamFigure, { name: Words; head: Words; unit: Words | null }> = {
  lead: { name: ["Hơn vàng", "Gold lead"], head: ["Hơn vàng", "Gold lead"], unit: ["mỗi ván", "a game"] },
  kills: { name: ["Hạ gục", "Kills"], head: ["Hạ gục", "Kills"], unit: ["mỗi ván", "a game"] },
  won: { name: ["Thắng", "Won"], head: ["Thắng", "Won"], unit: ["số ván", "of its games"] },
  blue: { name: ["Bên xanh", "Blue side"], head: ["Thắng bên xanh", "Blue side wins"], unit: null },
  red: { name: ["Bên đỏ", "Red side"], head: ["Thắng bên đỏ", "Red side wins"], unit: null },
  dragons: { name: ["Rồng", "Dragons"], head: ["Rồng", "Dragons"], unit: ["mỗi ván", "a game"] },
  slayers: { name: ["Tà thần", "Slayers"], head: ["Tà thần", "Slayers"], unit: ["mỗi ván", "a game"] },
  length: { name: ["Ván dài", "Long games"], head: ["Độ dài ván", "Game length"], unit: ["chỉ để xem", "only shown"] },
  towers: { name: ["Phá trụ", "Towers"], head: ["Phá trụ", "Towers"], unit: ["mỗi ván", "a game"] },
  given: { name: ["Ít bị hạ", "Few deaths"], head: ["Bị hạ", "Deaths"], unit: ["lần mỗi ván", "a game"] },
  gold: { name: ["Vàng", "Gold"], head: ["Vàng/phút", "Gold/min"], unit: ["cả đội", "whole team"] },
}

export const figureName = (figure: TeamFigure, text: Say) => text(...FIGURE_WORDS[figure].name)
export const figureHead = (figure: TeamFigure, text: Say) => text(...FIGURE_WORDS[figure].head)
export const figureUnit = (figure: TeamFigure, text: Say) => {
  const { unit } = FIGURE_WORDS[figure]
  return unit && text(...unit)
}

/** What each figure counts, for the head of its column and the order it gives. */
const COUNTS: Record<TeamFigure, Words> = {
  lead: ["Vàng hơn đối thủ khi hết ván, trung bình mỗi ván", "Gold ahead as a game ends, on average"],
  kills: ["Số hạ gục trung bình mỗi ván", "Kills in an average game"],
  won: ["Phần số ván thắng", "The share of games won"],
  blue: ["Phần số ván thắng khi ở bên xanh", "The share of games won on the blue side"],
  red: ["Phần số ván thắng khi ở bên đỏ", "The share of games won on the red side"],
  dragons: ["Số Rồng lấy được trung bình mỗi ván", "Dragons taken in an average game"],
  slayers: ["Số Tà thần lấy được trung bình mỗi ván", "Dark Slayers taken in an average game"],
  length: ["Một ván của đội dài trung bình bao lâu", "How long an average game of the team lasts"],
  towers: ["Số trụ phá được trung bình mỗi ván", "Towers taken in an average game"],
  given: ["Số lần bị hạ trung bình mỗi ván, ít nhất trước", "Deaths in an average game, fewest first"],
  gold: ["Vàng cả đội kiếm được mỗi phút", "Gold the team earns in a minute"],
}
export const figureCounts = (figure: TeamFigure, text: Say) => text(...COUNTS[figure])

/** A figure as it is written, a dash where no game tells it; a lead says which way it goes. */
export function teamFigure(figure: TeamFigure, value: number | null, languageTag: string): string {
  if (value == null) return "–"
  if (figure === "length") return clock(Math.round(value))
  if (figure === "won" || figure === "blue" || figure === "red")
    return value.toLocaleString(languageTag, { style: "percent", maximumFractionDigits: 0 })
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
  const count = gamesText(read, text, languageTag)
  const out = count + (read < games ? text(" có số cuối ván", " with end of game numbers") : "")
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
    case "dragons":
      return {
        label: text(`Trung bình lấy ${said} Rồng mỗi ván`, `${said} dragons in an average game`),
        line: `${number(sum)} ${text("Rồng", "dragons")} ÷ ${out}`,
      }
    case "slayers":
      return {
        label: text(`Trung bình lấy ${said} Tà thần mỗi ván`, `${said} Dark Slayers in an average game`),
        line: `${number(sum)} ${text("Tà thần", "Dark Slayers")} ÷ ${out}`,
      }
    case "won":
      return {
        label: text(`Thắng ${said} số ván`, `Won ${said} of its games`),
        line: text(`Thắng ${number(sum)} trong ${out}`, `Won ${number(sum)} of ${out}`),
      }
    case "blue":
      return {
        label: text(`Thắng ${said} số ván ở bên xanh`, `Won ${said} of its games on the blue side`),
        line: text(`Thắng ${number(sum)} trong ${count}`, `Won ${number(sum)} of ${count}`),
      }
    case "red":
      return {
        label: text(`Thắng ${said} số ván ở bên đỏ`, `Won ${said} of its games on the red side`),
        line: text(`Thắng ${number(sum)} trong ${count}`, `Won ${number(sum)} of ${count}`),
      }
    case "length":
      return {
        label: text(`Ván của đội dài trung bình ${said}`, `Its games last ${said} on average`),
        line: `${number(Math.round(sum / 60))} ${text("phút", "minutes")} ÷ ${count}`,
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

/** A place among the teams of a competition: "No. 2 of 16 teams"; for a figure that is no merit, what it is the place of. */
export const teamPlaceText = (figure: TeamFigure, { rank, of }: Place, text: Say) =>
  isNeutral(figure)
    ? text(`Dài thứ ${rank} trong ${of} đội`, `No. ${rank} in length of ${of} teams`)
    : text(`Hạng ${rank} trong ${of} đội`, `No. ${rank} of ${of} teams`)
/** The same place in a word or two, under or beside its figure. */
export const teamPlaceShort = (figure: TeamFigure, place: Place, text: Say) =>
  isNeutral(figure) ? text(`dài thứ ${place.rank}`, `No. ${place.rank}`) : placeText(place, text)
/**
 * What stands beside a figure on the page of a match: its place, or for what a team won on one side how many of its
 * games there it won, since a handful of games weighs little whatever share of them it is.
 */
export function teamBeside(
  { sums, places }: Pick<TeamMember, "sums" | "places">,
  figure: TeamFigure,
  text: Say,
  languageTag: string,
): string | null {
  const place = places[figure]
  if (!isOfSide(figure)) return place && teamPlaceShort(figure, place, text)
  const { sum, games } = sums[figure]
  return games ? `${sum.toLocaleString(languageTag)}/${gamesText(games, text, languageTag)}` : null
}
