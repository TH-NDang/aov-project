import type { CompetitionPlan, CompetitionView } from "@aov/community-contracts"
import { placeShare, placeSpan, prizeOrder } from "@aov/community-contracts/prize-lines"
import { prizeLedger, type PaidTable, type PrizeLedger, type TeamMoney } from "@aov/community-contracts/prize-money"
import type { TitleText } from "@aov/community-contracts/match-titles"
import { legName, stageLegs } from "@aov/community-contracts/stage-legs"
import { competitionStatus } from "./competition-model.ts"
import { stageName } from "./match-labels.ts"
import { namesFinalsMvp, underTitle } from "./peek-honours.ts"
import { finishOrder } from "./podium.ts"
import { settledPlaces } from "./settled-places.ts"

/** An amount in the competition's currency, as the reader writes money; a code Intl does not know follows the number. */
export function prizeMoney(amount: number, currency: string, locale: string) {
  try {
    if (/^[A-Z]{3}$/.test(currency))
      return new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 }).format(amount)
  } catch {
    // An unknown code reads as text after the number.
  }
  return `${new Intl.NumberFormat(locale).format(amount)}${currency ? ` ${currency}` : ""}`
}

/** An amount in words of its size, such as "1.97 billion" or "310 million", for a part beside the whole that names the currency. */
export const prizeShort = (amount: number, locale: string) =>
  new Intl.NumberFormat(locale, { notation: "compact", compactDisplay: "long", maximumFractionDigits: 2 }).format(
    amount,
  )

/**
 * A place of the prize table: one the lines pay, or one teams have settled below them. `pays` is what it pays each team
 * that holds it; `teams` hold it so far, in the order they finished, and `open` more are still to settle it.
 */
export type PrizePlace = { place: string; first: number; pays: number; teams: TeamMoney[]; open: number }

/**
 * The prize money of a competition as its overview shows it: the places the lines pay, each with the teams that have
 * settled it, then the teams that hold no place yet but have taken part in a match the lines pay for.
 */
export type PrizeBoard = {
  ledger: PrizeLedger
  over: boolean
  /** The places, the first first: those the lines pay, and those below them where their teams have taken money. */
  places: PrizePlace[]
  /** Teams without a place yet, by the money they have taken. */
  unplaced: TeamMoney[]
  /** The matches the lines pay for, and how many of them have ended. */
  matches: number
  ended: number
}

/**
 * Works out the board of a competition from its plan, its results and the places settled so far (`settledPlaces`):
 * a team takes its place, and the money of it, as soon as nothing still to play can change it. Places that overlap,
 * as teams at "3–4" over the lines of 3 and of 4, make one place that pays each team its share.
 */
export function prizeBoard(view: CompetitionView, now = Date.now()): PrizeBoard {
  const { plan, resolved } = view.content
  const over = competitionStatus(view.content, now) === "FINISHED"
  const settled = settledPlaces(view, now)
  const ledger = prizeLedger(plan, resolved, settled)
  const order = finishOrder(view, settled)
  const lines = plan.prizes ?? []
  const spanOf = (team: TeamMoney) => placeSpan(team.place)
  const spans = [
    ...prizeOrder(lines).places.map((line) => placeSpan(line.place)!),
    ...ledger.teams.map(spanOf).filter((span) => span != null),
  ].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const merged: [number, number][] = []
  for (const [first, last] of spans) {
    const top = merged.at(-1)
    if (top && first <= top[1]) top[1] = Math.max(top[1], last)
    else merged.push([first, last])
  }
  const places = merged
    .map(([first, last]): PrizePlace => {
      const place = first === last ? String(first) : `${first}–${last}`
      const teams = ledger.teams
        .filter((team) => {
          const span = spanOf(team)
          return !!span && first <= span[0] && span[1] <= last
        })
        .sort((a, b) => spanOf(a)![0] - spanOf(b)![0] || order(a.teamId, b.teamId))
      return { place, first, pays: placeShare(lines, place), teams, open: Math.max(0, last - first + 1 - teams.length) }
    })
    // A place no line pays shows only where its teams took money of their matches.
    .filter((place) => place.pays > 0 || place.teams.some((team) => team.total > 0))
  const unplaced = ledger.teams
    .filter((team) => team.place == null && (team.won + team.lost > 0 || team.total > 0))
    .sort((a, b) => b.total - a.total || b.won - a.won || a.lost - b.lost || order(a.teamId, b.teamId))
  const matches = ledger.tables.reduce((sum, table) => sum + table.matches, 0)
  const ended = ledger.tables.reduce((sum, table) => sum + table.ended, 0)
  return { ledger, over, places, unplaced, matches, ended }
}

/** What a team has taken from a competition so far, by its place and its matches; null where nothing. */
export function teamPrize(view: CompetitionView, teamId: string, now = Date.now()): number | null {
  const total = prizeBoard(view, now).ledger.teams.find((team) => team.teamId === teamId)?.total ?? 0
  return total > 0 ? total : null
}

/**
 * What an award recorded without money pays each of its recipients by the announced lines: the line it is titled by,
 * as a whole or as one part of it, or the Finals MVP's line for an award that names the Finals MVP; paid to each where
 * the line says so, else shared by the awards under the line. Null where no line pays it.
 */
export function awardShare(view: CompetitionView, title: string): number | null {
  const awards = prizeOrder(view.content.plan.prizes ?? []).awards.filter((line) => !!line.award?.trim())
  // The longest title first, so a line of "Finals MVP" wins over one of "MVP".
  const fitting = awards
    .filter((line) => underTitle(title, line.award!))
    .sort((a, b) => b.award!.length - a.award!.length)
  const line = fitting[0] ?? (namesFinalsMvp(title) ? awards.find((item) => namesFinalsMvp(item.award!)) : undefined)
  if (!line?.amount) return null
  if (line.each) return line.amount
  const count = (view.content.tournament.awards ?? []).filter((award) => underTitle(award.title, line.award!)).length
  return line.amount / Math.max(1, count)
}

/** The name of a score table: the stage's name, then its leg where the stage has legs. */
export function tableName(
  table: Pick<PaidTable, "stageCode" | "leg">,
  plan: Pick<CompetitionPlan, "stages" | "matches">,
  text: TitleText,
) {
  const stage = plan.stages.find((item) => item.code === table.stageCode)
  const name = stage ? stageName(stage.name) : table.stageCode
  const count = stage ? stageLegs(stage, plan.matches).count : 1
  if (table.leg == null || count < 2) return name
  return `${name} · ${legName(table.leg, count, text)}`
}
