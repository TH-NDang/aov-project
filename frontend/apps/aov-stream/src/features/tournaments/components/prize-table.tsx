import { useMemo } from "react"
import type { CompetitionView } from "@aov/community-contracts"
import type { PrizeLedger } from "@aov/community-contracts/prize-money"
import { useStreamLocale } from "../../../components/stream-locale"
import { prizeBoard, prizeMoney, prizeShort } from "../../../lib/prize-model"
import { PrizePlaces } from "./prize-places"
import { PrizeRules } from "./prize-rules"
import "./prize-table.css"

type Text = (vi: string, en: string) => string
type Part = { kind: "place" | "paid" | "left" | "later" | "awards"; amount: number; label: string }

/** What the money of the competition is made of, as it stands: paid by place and by match, still to come, to players. */
function splitOf(ledger: PrizeLedger, ended: number, matches: number, text: Text): Part[] {
  const { places, matches: money, awards } = ledger
  const waiting = places.total - places.paid
  const open = matches - ended
  const parts: Part[] = [
    {
      kind: "place",
      amount: places.paid,
      label: waiting ? text("Theo hạng, đã chia", "By place, paid") : text("Theo hạng", "By place"),
    },
    {
      kind: "paid",
      amount: money.paid,
      label: open
        ? text(`Đã chia theo ${ended} trận`, `Paid for ${ended} matches`)
        : text("Theo kết quả trận", "By match result"),
    },
    { kind: "left", amount: money.least, label: text(`Còn ${open} trận`, `${open} matches to play`) },
    { kind: "later", amount: waiting, label: text("Theo hạng, chia khi xếp hạng", "By place, paid once placed") },
    { kind: "awards", amount: awards.total, label: text("Giải cá nhân", "Individual awards") },
  ]
  return parts.filter((part) => part.amount > 0)
}

/**
 * The prize money of a competition, worked out from the rules the organizer announced and the results: the whole in
 * gold, a bar of what it is made of, the table by place that fills in as teams settle their places, and the rules
 * folded below. Before the rules pay any place or any team has taken anything, the rules show open.
 */
export function PrizeTable({ view }: { view: CompetitionView }) {
  const { text, languageTag } = useStreamLocale()
  const board = useMemo(() => prizeBoard(view), [view])
  const { ledger, over, places, unplaced, matches, ended } = board
  const { plan } = view.content
  const money = (amount: number) => prizeMoney(amount, plan.currency, languageTag)
  const short = (amount: number) => prizeShort(amount, languageTag)
  const { least, most, whole } = ledger.total
  const sum = least === most ? money(least) : `${money(least)} – ${money(most)}`
  const split = splitOf(ledger, ended, matches, text)
  const rules = <PrizeRules view={view} tables={ledger.tables} />

  return (
    <div className="tn-prize">
      <header className="tn-prize-head">
        <strong>
          {sum}
          {!whole && least === most && "+"}
        </strong>
        {!over && ended < matches && (
          <small>{text(`Tạm tính sau ${ended}/${matches} trận`, `So far, after ${ended} of ${matches} matches`)}</small>
        )}
      </header>
      {split.length > 1 && (
        <>
          <div
            className="tn-prize-split"
            role="img"
            aria-label={split.map((part) => `${part.label} ${short(part.amount)}`).join(", ")}
          >
            {split.map((part) => (
              <i key={part.kind} data-part={part.kind} style={{ flexGrow: part.amount }} />
            ))}
          </div>
          <ul className="tn-prize-legend" aria-hidden="true">
            {split.map((part) => (
              <li key={part.kind}>
                <i data-part={part.kind} />
                {part.label} <b>{short(part.amount)}</b>
              </li>
            ))}
          </ul>
        </>
      )}
      {places.length || unplaced.length ? (
        <>
          <PrizePlaces view={view} board={board} />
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
