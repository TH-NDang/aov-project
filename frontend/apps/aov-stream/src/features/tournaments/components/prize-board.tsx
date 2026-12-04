import type { CompetitionView, PrizeLine } from "@aov/community-contracts"
import { placeSpan, prizeOrder, prizeTotal } from "@aov/community-contracts/prize-lines"
import { RankBadge } from "@aov/ui/components/rank-badge"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionChampion, finalTable, type ChampionTeam } from "../../../lib/champion-model"
import { TeamTag } from "./team-tag"
import "./prize-board.css"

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

/** The teams that hold the places of a line: the final table's, else the champion's and the runner-up's. */
function holders(view: CompetitionView, line: PrizeLine): ChampionTeam[] {
  const span = placeSpan(line.place)
  if (!span) return []
  const table = finalTable(view).filter(({ place }) => {
    const at = placeSpan(place)
    return at && at[0] >= span[0] && at[1] <= span[1]
  })
  if (table.length) return table.map(({ team }) => team)
  const champion = competitionChampion(view)
  if (span[0] === 1 && span[1] === 1 && champion) return [champion.winner]
  if (span[0] === 2 && span[1] === 2 && champion?.runnerUp) return [champion.runnerUp]
  return []
}

function Holder({ view, team }: { view: CompetitionView; team: ChampionTeam }) {
  return team.id ? <TeamTag view={view} id={team.id} /> : <span className="tn-prize-name">{team.name}</span>
}

/**
 * The prize money as the organizer announced it: the sum, the three medals on cards of their own, the other places as
 * a ladder, the awards beside. Each place names its teams once the competition has placed them.
 */
export function PrizeBoard({ view }: { view: CompetitionView }) {
  const { text, languageTag } = useStreamLocale()
  const lines = view.content.plan.prizes ?? []
  if (!lines.length) return null
  const currency = view.content.plan.currency
  const money = (amount: number) => prizeMoney(amount, currency, languageTag)
  const { places, awards } = prizeOrder(lines)
  const total = prizeTotal(lines)
  const medal = (line: PrizeLine) => {
    const span = placeSpan(line.place)!
    return span[0] === span[1] && span[0] <= 3
  }
  const placeName = (line: PrizeLine) => {
    const [first, last] = placeSpan(line.place)!
    return first === last
      ? text(`Hạng ${first}`, `Place ${first}`)
      : text(`Hạng ${first}–${last}`, `Places ${first}–${last}`)
  }
  return (
    <div className="tn-prize">
      <header>
        <small>{text("Tổng tiền thưởng", "Prize pool")}</small>
        <strong>
          {money(total.sum)}
          {!total.whole && "+"}
        </strong>
      </header>
      <ol className="tn-prize-medals">
        {places.filter(medal).map((line) => {
          const place = placeSpan(line.place)![0]
          return (
            <li key={line.place} data-place={place}>
              <RankBadge place={place} size={34} />
              <span className="tn-prize-medal">
                <small>
                  {place === 1
                    ? text("Vô địch", "Champion")
                    : place === 2
                      ? text("Á quân", "Runner-up")
                      : placeName(line)}
                </small>
                <strong>{money(line.amount)}</strong>
              </span>
              {holders(view, line).map((team) => (
                <Holder key={team.id ?? team.name} view={view} team={team} />
              ))}
            </li>
          )
        })}
      </ol>
      <div className="tn-prize-rest">
        {places.some((line) => !medal(line)) && (
          <ol className="tn-prize-ladder">
            {places
              .filter((line) => !medal(line))
              .map((line) => (
                <li key={line.place}>
                  <span className="tn-prize-place">{placeName(line)}</span>
                  <span className="tn-prize-teams">
                    {holders(view, line).map((team) => (
                      <Holder key={team.id ?? team.name} view={view} team={team} />
                    ))}
                  </span>
                  <strong>{money(line.amount)}</strong>
                </li>
              ))}
          </ol>
        )}
        {awards.length > 0 && (
          <ul className="tn-prize-awards">
            {awards.map((line, index) => (
              <li key={`${line.award}:${index}`}>
                <span>{line.award}</span>
                <strong>{money(line.amount)}</strong>
                {line.each && (
                  <small>
                    {line.each === "ROLE" ? text("mỗi vị trí", "each role") : text("mỗi tuyển thủ", "each player")}
                  </small>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
