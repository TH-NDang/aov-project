import type { Side } from "@aov/community-contracts"
import { gamesText, shownText } from "../../../lib/feed-words"
import type { Question } from "../../../lib/finder-model"
import type { FeedGame } from "../../../lib/game-feed"
import type { HeroLine, Tally } from "../../../lib/hero-model"
import { wonShare } from "../../../lib/heroes-view"
import { ENOUGH_FOR_SHARE, shareText } from "../../../lib/shares"
import { statsHref } from "../../../lib/statistics-routes"
import { wonTone, type Figure } from "./figure-table"
import type { StatsData } from "./stats-data"

/*
 * What a hero's figures say, alike in the list of all heroes and at the head of one hero's panel: how much the teams
 * wanted it in the draft, then how it did once picked.
 */

export type Say = (vi: string, en: string) => string
export type Names = readonly [vi: string, en: string]

/** What the figures of a column count. */
export type Column = "presence" | "picks" | "bans" | "wins" | "blue" | "red" | "mvp"

/** How much the teams wanted a hero in the draft, then how it did once picked. */
export const WANTED: Column[] = ["presence", "picks", "bans"]
export const DID: Column[] = ["wins", "blue", "red", "mvp"]

/** The name of each column and, said once in its tip, what it counts. */
export const HEADS: Record<Column, { name: Names; counts: Names }> = {
  presence: {
    name: ["Có mặt", "Presence"],
    counts: ["Được chọn hoặc bị cấm, trên số ván", "Picked or banned, of the games"],
  },
  picks: { name: ["Được chọn", "Picked"], counts: ["Được chọn, trên số ván", "Picked, of the games"] },
  bans: { name: ["Bị cấm", "Banned"], counts: ["Bị cấm, trên số ván", "Banned, of the games"] },
  wins: { name: ["Tỷ lệ thắng", "Win rate"], counts: ["Thắng, trên số ván được chọn", "Won, of the games picked"] },
  blue: { name: ["Bên xanh", "Blue side"], counts: ["Tỷ lệ thắng khi ở bên xanh", "Win rate on the blue side"] },
  red: { name: ["Bên đỏ", "Red side"], counts: ["Tỷ lệ thắng khi ở bên đỏ", "Win rate on the red side"] },
  mvp: { name: ["MVP", "MVP"], counts: ["Số ván người chơi tướng này là MVP", "Games its player was MVP"] },
}

/** How many games each hero was played by the MVP of the game. */
export function heroMvps(games: FeedGame[]) {
  const counts = new Map<string, number>()
  for (const game of games) {
    if (!game.mvpId) continue
    for (const side of game.sides)
      for (const pick of side.picks)
        if (pick.playerId === game.mvpId) counts.set(pick.hero.key, (counts.get(pick.hero.key) ?? 0) + 1)
  }
  return counts
}

/** A share of `whole`, or the count alone where there are too few games for a share. */
function shareOf(part: number, whole: number) {
  return whole >= ENOUGH_FOR_SHARE ? shareText(part, whole) : null
}

/**
 * What each cell of a hero says. Where the table is narrow the win rate stands over the games it was picked in, and its
 * record moves into its tip.
 */
export function figures(
  data: StatsData,
  line: HeroLine,
  mvps: number,
  narrow: boolean,
  text: Say,
  languageTag: string,
): Record<Column, Figure> {
  const { hero, seen, picks, bans, wins, losses, blue, red } = line
  const { games, shown } = data.counted
  const scope = data.period?.key
  const only = shownText(data.counted, text)
  const number = (value: number) => value.toLocaleString(languageTag)
  const played = (count: number) => gamesText(count, text, languageTag)
  const opens = (count: number, question: Partial<Question>) =>
    count > 0 ? statsHref(data.view.id, { question, scope }) : null
  const record = (tally: Pick<Tally, "wins" | "losses">) =>
    text(
      `thắng ${number(tally.wins)}, thua ${number(tally.losses)}`,
      `won ${number(tally.wins)}, lost ${number(tally.losses)}`,
    )
  const side = (code: Side, tally: Tally): Figure => {
    const where = code === "BLUE" ? text("bên xanh", "blue side") : text("bên đỏ", "red side")
    const share = wonShare(tally)
    return {
      main: share ?? "–",
      under: played(tally.games),
      tone: share ? wonTone(tally.wins, tally.losses) : undefined,
      said: tally.games
        ? `${hero.name}, ${where}: ${record(tally)}`
        : text(`${hero.name} chưa được chọn ở ${where}`, `${hero.name} never picked on the ${where}`),
      to: opens(tally.wins + tally.losses, { pick: [hero], side: code }),
    }
  }
  const won = wonShare(line)
  return {
    presence: {
      main: shareOf(seen, shown) ?? number(seen),
      under: played(seen),
      said: text(
        `${hero.name} có mặt ${number(seen)} trong ${number(shown)} ván${only}`,
        `${hero.name} seen in ${number(seen)} of ${number(shown)} games${only}`,
      ),
      to: null,
    },
    picks: {
      main: shareOf(picks, games) ?? number(picks),
      under: played(picks),
      said: text(
        `${hero.name} được chọn ${number(picks)} trong ${number(games)} ván`,
        `${hero.name} picked in ${number(picks)} of ${number(games)} games`,
      ),
      to: opens(picks, { pick: [hero] }),
    },
    bans: {
      main: shareOf(bans, shown) ?? number(bans),
      under: played(bans),
      said: text(
        `${hero.name} bị cấm ${number(bans)} trong ${number(shown)} ván${only}`,
        `${hero.name} banned in ${number(bans)} of ${number(shown)} games${only}`,
      ),
      to: opens(bans, { ban: [hero] }),
    },
    wins: {
      main: won ?? "–",
      under: !picks ? text("chưa được chọn", "never picked") : narrow ? played(picks) : record(line),
      tone: won ? wonTone(line.wins, line.losses) : undefined,
      said: picks
        ? text(`${hero.name}: ${record(line)}`, `${hero.name}: ${record(line)}`)
        : text(`${hero.name} chưa được chọn`, `${hero.name} was never picked`),
      to: opens(wins + losses, { pick: [hero] }),
    },
    blue: side("BLUE", blue),
    red: side("RED", red),
    mvp: {
      main: mvps ? number(mvps) : "–",
      under: "",
      said: text(`${hero.name}: MVP ${played(mvps)}`, `${hero.name}: MVP in ${played(mvps)}`),
      to: null,
    },
  }
}
