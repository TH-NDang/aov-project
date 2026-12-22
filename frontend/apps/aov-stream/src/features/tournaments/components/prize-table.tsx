import { useMemo } from "react"
import type { CompetitionView } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { prizeAwards } from "../../../lib/prize-awards"
import { prizeBoard, prizeMoney } from "../../../lib/prize-model"
import { PrizeLists } from "./prize-lists"
import { PrizePlaces } from "./prize-places"
import { PrizeRules } from "./prize-rules"
import "./prize-table.css"

/**
 * The prize money of a competition, worked out from the rules the organizer announced and the results: the whole in
 * gold, then the places that fill in as teams settle them beside the awards the lines pay, which fill in as players
 * are named, and the rules folded below. No key or bar says what the whole is made of: the lists show it. While matches still pay, the whole is a
 * guess so far, which its tip says. Before the rules pay any place or any team has taken anything, the rules show open.
 */
export function PrizeTable({ view }: { view: CompetitionView }) {
  const { text, languageTag } = useStreamLocale()
  const board = useMemo(() => prizeBoard(view), [view])
  const { ledger, over, places, unplaced, matches, ended } = board
  const { plan } = view.content
  const money = (amount: number) => prizeMoney(amount, plan.currency, languageTag)
  const { least, most, whole } = ledger.total
  const sum = (
    <strong>
      {least === most ? money(least) : `${money(least)} – ${money(most)}`}
      {!whole && least === most && "+"}
    </strong>
  )
  const rules = <PrizeRules view={view} tables={ledger.tables} />
  const awards = prizeAwards(view, text("MVP chung kết", "Finals MVP"))
  // Rules that pay by place alone, and every rule before any team has money, list the places beside the awards; once
  // matches have paid some team, the table of places says more, with the awards listed under it.
  const byMatch = unplaced.length > 0 || (ledger.tables.length > 0 && places.some((place) => place.teams.length > 0))
  const laid = byMatch ? (
    <>
      <PrizePlaces view={view} board={board} />
      <PrizeLists view={view} board={board} awards={awards} places={false} />
    </>
  ) : (
    <PrizeLists view={view} board={board} awards={awards} />
  )

  return (
    <div className="tn-prize">
      <header className="tn-prize-head">
        {!over && ended < matches ? (
          <Tip label={text(`Tạm tính sau ${ended}/${matches} trận`, `So far, after ${ended} of ${matches} matches`)}>
            {sum}
          </Tip>
        ) : (
          sum
        )}
      </header>
      {places.length || unplaced.length ? (
        <>
          {laid}
          <details className="tn-prize-fold">
            <summary>{text("Quy chế thưởng của giải", "Prize rules")}</summary>
            <div className="tn-prize-fold-body">{rules}</div>
          </details>
        </>
      ) : (
        rules
      )}
    </div>
  )
}
