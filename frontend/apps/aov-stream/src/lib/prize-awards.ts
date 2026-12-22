import type { CompetitionView } from "@aov/community-contracts"
import { LINEUP_ROLES, prizeOrder } from "@aov/community-contracts/prize-lines"
import { awardGroups, type AwardGroup, type AwardPlace } from "./award-board.ts"
import { competitionAwards, namesFinalsMvp, underTitle } from "./peek-honours.ts"

/**
 * An award a prize line pays: its title as the line names it, what it pays each of its holders, whether it is the
 * Finals MVP or a line-up with a seat a lane, how many seats it has and who holds them so far.
 */
export type PrizeAward = {
  title: string
  pays: number
  finals: boolean
  lineup: boolean
  seats: number
  holders: AwardPlace[]
}

/** Whether a group of awards is the one a prize line pays: titled by it, or both the Finals MVP. */
const paidBy = (group: AwardGroup, line: string) =>
  underTitle(group.title, line) || (group.finals && namesFinalsMvp(line))

/**
 * The awards the prize lines of a competition pay, the Finals MVP first, then as listed, each with its holders so far; `finalsTitle` names the
 * Finals MVP the final gave, where no award is titled so. A line-up paid by the role has a seat for each role; any
 * other award, a seat for each holder, one before anybody holds it.
 */
export function prizeAwards(view: CompetitionView, finalsTitle: string): PrizeAward[] {
  const lines = prizeOrder(view.content.plan.prizes ?? []).awards.filter((line) => !!line.award?.trim())
  const groups = awardGroups(view, competitionAwards(view, finalsTitle))
  // The Finals MVP leads, as the organizers name it first; the others keep the order of the lines.
  const ordered = [...lines].sort((a, b) => Number(namesFinalsMvp(b.award!)) - Number(namesFinalsMvp(a.award!)))
  return ordered.map((line) => {
    const title = line.award!.trim()
    const group = groups.find((item) => paidBy(item, title))
    const holders = group?.awards ?? []
    const lineup = line.each === "ROLE" || !!group?.lineup
    const seats = Math.max(lineup ? LINEUP_ROLES : 1, holders.length)
    const pays = line.each || holders.length <= 1 ? line.amount : Math.round(line.amount / holders.length)
    return { title, pays, finals: namesFinalsMvp(title), lineup, seats, holders }
  })
}

/** Whether the prize money of a competition already shows an award group, as one of the awards its lines pay. */
export function paidAward(view: CompetitionView, group: AwardGroup): boolean {
  return prizeOrder(view.content.plan.prizes ?? []).awards.some((line) => !!line.award && paidBy(group, line.award))
}
