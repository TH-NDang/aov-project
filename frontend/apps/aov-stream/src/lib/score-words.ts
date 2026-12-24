import {
  damageShareOf,
  kdaRatio,
  killShare,
  perGame,
  perMinute,
  type Dealt,
  type EndTally,
  type Paced,
  type Scored,
} from "./end-stats.ts"
import { gamesText } from "./feed-words.ts"

type Say = (vi: string, en: string) => string
/** A figure in the words of a tip: `label` says what it means, `line` how it comes from the counts. */
export type Told = { label: string; line: string }
/** How many games some numbers are out of, of which only some were read when they ended. */
type Played = { games: number }

/** What the KDA is, in the words that stand under kills, deaths and assists. */
export const kdaRule = (text: Say) => text("(hạ gục + hỗ trợ) ÷ chết", "(kills + assists) ÷ deaths")

const tenths = (value: number, languageTag: string) =>
  value.toLocaleString(languageTag, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const percent = (value: number, languageTag: string) =>
  value.toLocaleString(languageTag, { style: "percent", maximumFractionDigits: 0 })

/** A count with its word: "78 kills", "1 kill". */
const counted = (count: number, vi: string, one: string, many: string, text: Say, languageTag: string) =>
  `${count.toLocaleString(languageTag)} ${text(vi, count === 1 ? one : many)}`
const killsText = (count: number, text: Say, tag: string) => counted(count, "hạ gục", "kill", "kills", text, tag)
const deathsText = (count: number, text: Say, tag: string) => counted(count, "lần chết", "death", "deaths", text, tag)
const assistsText = (count: number, text: Say, tag: string) => counted(count, "hỗ trợ", "assist", "assists", text, tag)

/** Kills, deaths and assists as counted: "3 kills, 1 death, 5 assists". */
export const scoreText = (numbers: Omit<Scored, "scored">, text: Say, languageTag: string) =>
  [
    killsText(numbers.kills, text, languageTag),
    deathsText(numbers.deaths, text, languageTag),
    assistsText(numbers.assists, text, languageTag),
  ].join(", ")

/** The games an average is taken over, and that only those with end of game numbers count where some have none. */
const readText = (read: number, games: number, text: Say, languageTag: string) =>
  gamesText(read, text, languageTag) + (read < games ? text(" có số cuối ván", " with end of game numbers") : "")

/**
 * What the KDA of some games says, so a reader can work it out again. Null while no game knows the counts.
 */
export function kdaTold(numbers: Scored, text: Say, languageTag: string): Told | null {
  const ratio = kdaRatio(numbers)
  if (ratio == null) return null
  const sum = `(${killsText(numbers.kills, text, languageTag)} + ${assistsText(numbers.assists, text, languageTag)})`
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
    line: `${sum} ÷ ${deathsText(numbers.deaths, text, languageTag)}${over}`,
  }
}

export type ScorePart = {
  key: "kills" | "deaths" | "assists" | "kda"
  name: string
  /** How it is worked out, for one its name does not tell. */
  rule?: string
  value: string
  told: Told
}

/** Kills, deaths and assists per game and the KDA they make, each with its own name; none while no game was read. */
export function scoreParts(numbers: Scored & Played, text: Say, languageTag: string): ScorePart[] {
  const { scored, kills, deaths, assists } = numbers
  const ratio = kdaTold(numbers, text, languageTag)
  if (!ratio) return []
  const read = readText(scored, numbers.games, text, languageTag)
  const part = (key: ScorePart["key"], total: number, count: string, name: string, label: Say): ScorePart => {
    const value = tenths(total / scored, languageTag)
    return { key, name, value, told: { label: label(value, value), line: `${count} ÷ ${read}` } }
  }
  return [
    part("kills", kills, killsText(kills, text, languageTag), text("hạ gục / ván", "kills / game"), (value) =>
      text(`Trung bình hạ gục ${value} lần mỗi ván`, `${value} kills in an average game`),
    ),
    part("deaths", deaths, deathsText(deaths, text, languageTag), text("chết / ván", "deaths / game"), (value) =>
      text(`Trung bình chết ${value} lần mỗi ván`, `${value} deaths in an average game`),
    ),
    part("assists", assists, assistsText(assists, text, languageTag), text("hỗ trợ / ván", "assists / game"), (value) =>
      text(`Trung bình hỗ trợ ${value} lần mỗi ván`, `${value} assists in an average game`),
    ),
    { key: "kda", name: "KDA", rule: kdaRule(text), value: tenths(kdaRatio(numbers)!, languageTag), told: ratio },
  ]
}

/** Kills, deaths and assists told together, where they stand as three numbers with strokes between them. */
export function scoreTold(numbers: Scored & Played, text: Say, languageTag: string): Told | null {
  const { scored, kills, deaths, assists } = numbers
  if (!scored) return null
  const counts = scoreText(numbers, text, languageTag)
  const each = (total: number) => tenths(total / scored, languageTag)
  return {
    label: text(
      `Mỗi ván hạ gục ${each(kills)}, chết ${each(deaths)}, hỗ trợ ${each(assists)}`,
      `${each(kills)} kills, ${each(deaths)} deaths, ${each(assists)} assists a game`,
    ),
    line: text(
      `${counts}, chia cho ${readText(scored, numbers.games, text, languageTag)}`,
      `${counts}, over ${readText(scored, numbers.games, text, languageTag)}`,
    ),
  }
}

/** The damage a player dealt or took per game. */
export function damageTold(
  numbers: Dealt & Played,
  way: "dealt" | "taken",
  text: Say,
  languageTag: string,
): Told | null {
  const [total, read] =
    way === "dealt" ? [numbers.damageDealt, numbers.dealtGames] : [numbers.damageTaken, numbers.takenGames]
  const each = perGame(total, read)
  if (each == null) return null
  const value = Math.round(each).toLocaleString(languageTag)
  return {
    label:
      way === "dealt"
        ? text(`Trung bình gây ${value} sát thương mỗi ván`, `${value} damage dealt in an average game`)
        : text(`Trung bình nhận ${value} sát thương mỗi ván`, `${value} damage taken in an average game`),
    line: `${total.toLocaleString(languageTag)} ${text("sát thương", "damage")} ÷ ${readText(read, numbers.games, text, languageTag)}`,
  }
}

/** The damage a player dealt or took per minute, which a long game does not raise. */
export function paceTold(numbers: Paced, way: "dealt" | "taken", text: Say, languageTag: string): Told | null {
  const [total, seconds] =
    way === "dealt" ? [numbers.dealtTimed, numbers.dealtSeconds] : [numbers.takenTimed, numbers.takenSeconds]
  const each = perMinute(total, seconds)
  if (each == null) return null
  const value = Math.round(each).toLocaleString(languageTag)
  const minutes = Math.round(seconds / 60).toLocaleString(languageTag)
  return {
    label:
      way === "dealt"
        ? text(`Trung bình gây ${value} sát thương mỗi phút`, `${value} damage dealt in an average minute`)
        : text(`Trung bình nhận ${value} sát thương mỗi phút`, `${value} damage taken in an average minute`),
    line: text(
      `${total.toLocaleString(languageTag)} sát thương ÷ ${minutes} phút thi đấu`,
      `${total.toLocaleString(languageTag)} damage ÷ ${minutes} minutes played`,
    ),
  }
}

/** How many of the games were won. */
export function winsTold({ wins, games }: Played & { wins: number }, text: Say, languageTag: string): Told | null {
  if (!games) return null
  const share = percent(wins / games, languageTag)
  const [won, all] = [wins.toLocaleString(languageTag), gamesText(games, text, languageTag)]
  return {
    label: text(`Thắng ${share} số ván đã chơi`, `Won ${share} of the games played`),
    line: text(`${won} ván thắng ÷ ${all}`, `${won} won ÷ ${all}`),
  }
}

/** How many of the team's kills a player took part in. */
export function killShareTold(tally: EndTally, text: Say, languageTag: string): Told | null {
  const share = killShare(tally)
  if (share == null) return null
  const [own, team] = [tally.involved.toLocaleString(languageTag), tally.teamKills.toLocaleString(languageTag)]
  const read = readText(tally.teamed, tally.games, text, languageTag)
  return {
    label: text(
      `Góp mặt trong ${percent(share, languageTag)} số hạ gục của đội`,
      `In on ${percent(share, languageTag)} of the team's kills`,
    ),
    line: text(
      `${own} hạ gục và hỗ trợ ÷ ${team} hạ gục của đội, trong ${read}`,
      `${own} kills and assists ÷ ${team} kills of the team, in ${read}`,
    ),
  }
}

/** The part of the team's damage a player dealt, which each game counts alike in. */
export function damageShareTold(tally: EndTally, text: Say, languageTag: string): Told | null {
  const share = damageShareOf(tally)
  if (share == null) return null
  const read = readText(tally.shared, tally.games, text, languageTag)
  return {
    label: text(
      `Gây ${percent(share, languageTag)} sát thương của cả đội`,
      `Dealt ${percent(share, languageTag)} of the team's damage`,
    ),
    line: text(
      `Tính phần của từng ván, rồi lấy trung bình của ${read}`,
      `The share in each game, averaged over ${read}`,
    ),
  }
}

/** What the plain counts of a career count: its games, the heroes in them and the tournaments they were played in. */
export function countsTold(
  { games, heroes, competitions }: Played & { heroes: number; competitions: number },
  text: Say,
  languageTag: string,
): Record<"games" | "heroes" | "competitions", Told> {
  const all = gamesText(games, text, languageTag)
  const [used, events] = [heroes.toLocaleString(languageTag), competitions.toLocaleString(languageTag)]
  return {
    games: {
      label: text(`Ra sân ${all}`, `Played ${all}`),
      line: text(
        `Cộng ở ${events} giải có ghi từng ván`,
        `Over the ${events} ${competitions === 1 ? "tournament" : "tournaments"} with games on record`,
      ),
    },
    heroes: {
      label: text(`${used} tướng khác nhau`, `${used} different ${heroes === 1 ? "hero" : "heroes"}`),
      line: text(`Đếm trong ${all} đã chơi`, `Counted over the ${all} played`),
    },
    competitions: {
      label: text(
        `${events} giải có ghi từng ván`,
        `${events} ${competitions === 1 ? "tournament" : "tournaments"} with games on record`,
      ),
      line: text("Chỉ đếm giải tuyển thủ đã ra sân", "Only those the player played a game in"),
    },
  }
}
