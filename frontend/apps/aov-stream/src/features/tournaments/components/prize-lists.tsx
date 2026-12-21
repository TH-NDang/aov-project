import type { CompetitionView } from "@aov/community-contracts"
import { medalOf, RankBadge } from "@aov/ui/components/rank-badge"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import type { PrizeAward } from "../../../lib/prize-awards"
import { prizeMoney, prizeShort, type PrizeBoard } from "../../../lib/prize-model"
import { AwardMark, AwardPays, AwardSeats, TeamSeats } from "./prize-awards"
import { onwardOf, PlaceGoes } from "./prize-places"
import "./prize-lists.css"

/**
 * The prize money as two lists side by side: the places, each its mark, what it pays, its teams and where it leads,
 * and the awards, each its mark, what it pays and its players; one under the other in a narrow column. Where a table
 * of the places stands above, as when matches pay, `places` is false and the awards list stands alone.
 */
export function PrizeLists({
  view,
  board,
  awards,
  places = true,
}: {
  view: CompetitionView
  board: PrizeBoard
  awards: PrizeAward[]
  places?: boolean
}) {
  const { text, languageTag } = useStreamLocale()
  const currency = view.content.plan.currency
  if (!places && !awards.length) return null
  return (
    <div className="tn-prize-lists" data-pair={(places && awards.length > 0) || undefined}>
      {places && (
        <section>
          <h3>{text("Theo hạng", "By place")}</h3>
          <ol className="tn-prize-list">
            {board.places.map((place) => {
              const money = prizeMoney(place.pays, currency, languageTag)
              return (
                <li key={place.place} className="tn-prize-row" data-medal={medalOf(place.first) || undefined}>
                  <span className="tn-prize-row-mark">
                    <span className="sr-only">{text("Hạng", "Place")} </span>
                    {place.place.includes("–") ? (
                      <span>{place.place}</span>
                    ) : (
                      <RankBadge place={place.place} size={28} />
                    )}
                  </span>
                  <span className="tn-prize-row-pays">
                    <Tip
                      label={place.teams.length + place.open > 1 ? text(`${money} mỗi đội`, `${money} each`) : money}
                    >
                      <b>{prizeShort(place.pays, languageTag)}</b>
                    </Tip>
                  </span>
                  <TeamSeats view={view} place={place} named={1} />
                  <PlaceGoes targets={onwardOf(view, place)} inline />
                </li>
              )
            })}
          </ol>
        </section>
      )}
      {awards.length > 0 && (
        <section>
          <h3>{text("Cá nhân", "Individual")}</h3>
          <ol className="tn-prize-list">
            {awards.map((award) => (
              <li key={award.title} className="tn-prize-row" data-lineup={award.lineup || undefined}>
                <AwardMark award={award} />
                <AwardPays view={view} award={award} />
                <AwardSeats view={view} award={award} />
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  )
}
