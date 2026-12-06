import { useMemo, type CSSProperties, type ReactNode } from "react"
import { onwardFromPlace, onwardOfTeam, type CompetitionView } from "@aov/community-contracts"
import { placeSpan } from "@aov/community-contracts/prize-lines"
import type { PrizeLedger, TeamMoney } from "@aov/community-contracts/prize-money"
import { RankBadge } from "@aov/ui/components/rank-badge"
import { FoldButton } from "../../../components/fold-button"
import { EntityPageLink } from "../../../components/go-link"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { oneStage, prizeBoard, prizeMoney, prizeShort, tableName } from "../../../lib/prize-model"
import { useFold } from "../../../lib/use-fold"
import { PrizeRules } from "./prize-rules"
import { QualificationName } from "./qualification-links"
import "./prize-table.css"

/** Rows shown before the rest unfold. */
const ROWS = 10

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

/** The later competitions that took a team, or, before they named their teams, those whose berths take its place. */
function onwardOf(view: CompetitionView, row: TeamMoney) {
  const taken = onwardOfTeam(view.qualification, row.teamId).map(({ onward }) => onward.competition)
  const span = placeSpan(row.place)
  const berthed = span ? onwardFromPlace(view.qualification, span[0]).map(({ onward }) => onward.competition) : []
  return taken.length ? taken : berthed
}

/** Where a team went on to from its place, as a pill; nothing where it went on to nowhere. */
function Onward({ view, row }: { view: CompetitionView; row: TeamMoney }) {
  const { text } = useStreamLocale()
  const targets = onwardOf(view, row)
  if (!targets.length) return null
  return (
    <span className="tn-prize-onward">
      <span className="sr-only">{text("Đi tiếp", "Qualified for")} </span>
      {targets.map((competition, index) => (
        <span key={competition.id}>
          {index > 0 && ", "}
          <QualificationName competition={competition} form="short" />
        </span>
      ))}
    </span>
  )
}

/**
 * The prize money team by team, worked out from the rules the organizer announced and the results: what each place and
 * each match paid every team, with the whole split above and the rules folded below. While the competition is on,
 * teams stand by what they have taken so far, with their record; once it is over, by where they finished, with where
 * they went on to. Before any team has taken anything, the rules show open.
 */
export function PrizeTable({ view }: { view: CompetitionView }) {
  const { text, languageTag } = useStreamLocale()
  const board = useMemo(() => prizeBoard(view), [view])
  const { ledger, over, rows, matches, ended } = board
  const fold = useFold(rows, ROWS, "prizes")
  const { plan } = view.content
  const money = (amount: number) => prizeMoney(amount, plan.currency, languageTag)
  const short = (amount: number) => prizeShort(amount, languageTag)
  const { least, most, whole } = ledger.total
  const sum = least === most ? money(least) : `${money(least)} – ${money(most)}`
  const split = splitOf(ledger, ended, matches, text)
  const widest = Math.max(1, ...rows.map((row) => row.total))
  const legs = oneStage(ledger.tables)
  const onward = over && rows.some((row) => onwardOf(view, row).length > 0)
  // The last column: where teams went on to once it is over, the places told so far while it is on.
  const tail = over ? onward : rows.some((row) => row.place)
  const partsOf = (row: TeamMoney): string => {
    const byMatch = row.byTable.reduce((total, value) => total + value, 0)
    const place = row.byPlace > 0 ? [text(`hạng ${short(row.byPlace)}`, `place ${short(row.byPlace)}`)] : []
    if (over || !ledger.tables.length) {
      const match = byMatch > 0 ? [text(`trận ${short(byMatch)}`, `matches ${short(byMatch)}`)] : []
      return [...place, ...match].join(" + ") || "—"
    }
    const tables = ledger.tables.map(
      (table, index) =>
        `${tableName(table, plan, text, legs).toLocaleLowerCase(languageTag)} ${short(row.byTable[index]!)}`,
    )
    return [...place, ...tables].join(" + ")
  }
  const rank = (row: TeamMoney, index: number): ReactNode => {
    if (over) return row.place ? <RankBadge place={row.place} size={28} /> : "–"
    const first = rows.findIndex((other) => other.total === row.total)
    return first < index ? first + 1 : index + 1
  }
  const later = (row: TeamMoney): ReactNode => {
    if (over) return <Onward view={view} row={row} />
    return row.place ? text(`hạng ${row.place}`, `place ${row.place}`) : null
  }
  const rules = <PrizeRules view={view} tables={ledger.tables} />

  return (
    <div className="tn-prize" data-over={over || undefined}>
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
      {rows.length ? (
        <>
          <ol className="tn-prize-rows" data-tail={tail || undefined}>
            <li className="tn-prize-top" aria-hidden="true">
              <span>{over ? text("Hạng", "Place") : "#"}</span>
              <span>{text("Đội", "Team")}</span>
              <span>{over ? text("Gồm", "Made of") : text("Theo trận", "By match")}</span>
              <span>{over ? text("Tổng", "Total") : text("Đã nhận", "Taken")}</span>
              <span>{over ? text("Đi tiếp", "Went on to") : text("Xếp hạng", "Placed")}</span>
            </li>
            {fold.rows.map((row, index) => {
              const team = view.content.teams[row.teamId]
              const name = team?.name ?? row.teamId
              const byMatch = row.byTable.reduce((total, value) => total + value, 0)
              return (
                <li key={row.teamId} className="tn-prize-row">
                  <span className="tn-prize-rank">
                    <span className="sr-only">{over ? text("Hạng", "Place") : "#"} </span>
                    {rank(row, index)}
                  </span>
                  <span className="tn-prize-team">
                    <EntityPageLink kind="TEAM" id={row.teamId} name={name} plain>
                      <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={name} />
                      <span className="tn-prize-full">{name}</span>
                      <span className="tn-prize-short">{team?.shortName || name}</span>
                    </EntityPageLink>
                    {!over && row.won + row.lost > 0 && (
                      <small>
                        <span className="sr-only">{text("thắng – thua", "won – lost")} </span>
                        {row.won}–{row.lost}
                      </small>
                    )}
                  </span>
                  <span className="tn-prize-how">
                    <span className="tn-prize-bar" aria-hidden="true">
                      {row.byPlace > 0 && (
                        <i data-part="place" style={{ "--part": row.byPlace / widest } as CSSProperties} />
                      )}
                      {byMatch > 0 && <i data-part="paid" style={{ "--part": byMatch / widest } as CSSProperties} />}
                    </span>
                    <span className="tn-prize-parts">{partsOf(row)}</span>
                  </span>
                  <b className="tn-prize-total">{money(row.total)}</b>
                  <span className="tn-prize-later">{later(row)}</span>
                </li>
              )
            })}
          </ol>
          <FoldButton fold={fold} more={text(`Xem thêm ${fold.rest} đội`, `Show ${fold.rest} more teams`)} />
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
