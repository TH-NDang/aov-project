import type { CompetitionView, PrizeLine } from "@aov/community-contracts"
import { lineScore, matchPay, placeSpan, prizeOrder } from "@aov/community-contracts/prize-lines"
import type { PaidTable } from "@aov/community-contracts/prize-money"
import { useStreamLocale } from "../../../components/stream-locale"
import { prizeShort, tableName } from "../../../lib/prize-model"
import "./prize-rules.css"

/**
 * The prize rules as the organizer announced them, entered once: what each place pays, what each score of a match pays
 * in each stage or leg, and the individual awards. Each amount reads in words of its size; the board above it gives the
 * sums in full.
 */
export function PrizeRules({ view, tables }: { view: CompetitionView; tables: PaidTable[] }) {
  const { text, languageTag } = useStreamLocale()
  const { plan } = view.content
  const { places, awards } = prizeOrder(plan.prizes ?? [])
  const short = (amount: number) => (amount ? prizeShort(amount, languageTag) : "0")
  const placeName = (line: PrizeLine) => {
    const [first, last] = placeSpan(line.place)!
    return first === last ? text(`Hạng ${first}`, `Place ${first}`) : text(`Hạng ${first}–${last}`, `${first}–${last}`)
  }
  const each = (line: PrizeLine) => {
    const span = placeSpan(line.place)
    if (span && span[1] > span[0]) return text("mỗi đội", "each")
    if (line.each === "ROLE") return text("mỗi vị trí", "each role")
    if (line.each === "PLAYER") return text("mỗi tuyển thủ", "each player")
    return null
  }
  const amount = (line: PrizeLine) => (
    <span>
      {short(line.amount)}
      {each(line) && <small> {each(line)}</small>}
    </span>
  )
  return (
    <div className="tn-prize-rules">
      {places.length > 0 && (
        <div>
          <h3>{text("Theo hạng", "By place")}</h3>
          <ul>
            {places.map((line) => (
              <li key={line.place}>
                <b>{placeName(line)}</b>
                {amount(line)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {tables.map((table) => {
        const stage = plan.stages.find((item) => item.code === table.stageCode)
        const pay = matchPay(table, stage?.bestOf ?? 1)
        const split = pay.least === pay.most ? short(pay.most) : `${short(pay.least)}–${short(pay.most)}`
        return (
          <div key={`${table.stageCode}:${table.leg ?? ""}`}>
            <h3>
              {text("Theo kết quả trận", "By match result")} · {tableName(table, plan, text)}
              <small>{text(`mỗi trận chia ${split}`, `${split} a match`)}</small>
            </h3>
            <ul>
              {table.lines.map((line) => {
                const [won, lost] = lineScore(line)!
                return (
                  <li key={line.score} data-won={won > lost || undefined}>
                    <b>
                      {won}–{lost}
                    </b>
                    {amount(line)}
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
      {awards.length > 0 && (
        <div>
          <h3>{text("Giải cá nhân", "Individual awards")}</h3>
          <ul>
            {awards.map((line, index) => (
              <li key={`${line.award}:${index}`}>
                <b>{line.award}</b>
                {amount(line)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
