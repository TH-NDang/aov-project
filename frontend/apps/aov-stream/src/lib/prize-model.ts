import type { CompetitionPlan, CompetitionView } from "@aov/community-contracts"
import { prizeOrder } from "@aov/community-contracts/prize-lines"
import { prizeLedger, type PaidTable, type PrizeLedger, type TeamMoney } from "@aov/community-contracts/prize-money"
import type { TitleText } from "@aov/community-contracts/match-titles"
import { legName, stageLegs } from "@aov/community-contracts/stage-legs"
import { competitionStatus } from "./competition-model.ts"
import { stageName } from "./match-labels.ts"
import { namesFinalsMvp, underTitle } from "./peek-honours.ts"
import { finishOrder, finishRanges } from "./podium.ts"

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
 * The prize money of a competition as its overview shows it: what each team has taken, in order, once a team has a
 * match the lines pay for or a place.
 */
export type PrizeBoard = {
  ledger: PrizeLedger
  /** Over, teams stand in the order they finished; before that, by the money they have taken. */
  over: boolean
  rows: TeamMoney[]
  /** The matches the lines pay for, and how many of them have ended. */
  matches: number
  ended: number
}

/** Works out the board of a competition from its plan, its results and the places its final table or podium tells. */
export function prizeBoard(view: CompetitionView, now = Date.now()): PrizeBoard {
  const { plan, resolved } = view.content
  const over = competitionStatus(view.content, now) === "FINISHED"
  const places = finishRanges(view, now)
  const ledger = prizeLedger(plan, resolved, places)
  const order = finishOrder(view, places)
  const rows = ledger.teams.filter((team) => team.place != null || team.won + team.lost > 0 || team.total > 0)
  rows.sort(
    over
      ? (a, b) => order(a.teamId, b.teamId)
      : (a, b) => b.total - a.total || b.won - a.won || a.lost - b.lost || order(a.teamId, b.teamId),
  )
  const matches = ledger.tables.reduce((sum, table) => sum + table.matches, 0)
  const ended = ledger.tables.reduce((sum, table) => sum + table.ended, 0)
  return { ledger, over, rows, matches, ended }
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

/**
 * The name of a score table: its leg where the stage has legs, after the stage's name unless `bare`, where the reader
 * knows the stage already.
 */
export function tableName(
  table: Pick<PaidTable, "stageCode" | "leg">,
  plan: Pick<CompetitionPlan, "stages" | "matches">,
  text: TitleText,
  bare = false,
) {
  const stage = plan.stages.find((item) => item.code === table.stageCode)
  const name = stage ? stageName(stage.name) : table.stageCode
  const count = stage ? stageLegs(stage, plan.matches).count : 1
  if (table.leg == null || count < 2) return name
  const leg = legName(table.leg, count, text)
  return bare ? leg : `${name} · ${leg}`
}

/** Whether every table is a leg of one stage, so that a leg's name alone tells them apart. */
export const oneStage = (tables: Pick<PaidTable, "stageCode" | "leg">[]) =>
  tables.length > 1 && tables.every((table) => table.stageCode === tables[0]!.stageCode && table.leg != null)
