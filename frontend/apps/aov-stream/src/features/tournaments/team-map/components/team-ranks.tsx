import { RegionMark } from "../../../../components/region-mark"
import { useStreamLocale } from "../../../../components/stream-locale"
import { competitionRegionName } from "../../../../lib/competition-filters"
import type { MapTeam, LandCode } from "../model/team-influence.ts"
import { TeamRow } from "./team-row"
import "./team-ranks.css"

/** The teams each country shows while all of them are listed. */
const FEW = 5
const ORDER: readonly LandCode[] = ["VN", "TH", "TW", "ID"]

/** The teams of the map as a list, by country, the most influential first; choosing one opens it on the map. */
export function TeamRanks({
  lands,
  land,
  chosen,
  onLand,
  onChoose,
}: {
  lands: ReadonlyMap<LandCode, MapTeam[]> | null
  /** The one country listed whole. */
  land: LandCode | null
  chosen: string | null
  onLand: (code: string) => void
  onChoose: (teamId: string | null) => void
}) {
  const { text, languageTag } = useStreamLocale()
  if (!lands)
    return (
      <div className="tm-ranks" role="status" aria-label={text("Đang tải các đội", "Loading the teams")}>
        {Array.from({ length: 12 }, (_, at) => (
          <span key={at} className="hub-skeleton tm-ghost" />
        ))}
      </div>
    )
  return (
    <aside
      className="tm-ranks"
      data-alone={land ? "" : undefined}
      aria-label={text("Các đội trên bản đồ", "Teams on the map")}
    >
      {(land ? [land] : ORDER).map((code) => {
        const teams = lands.get(code) ?? []
        const shown = land ? teams : teams.slice(0, FEW)
        const name = competitionRegionName(code, languageTag)
        return (
          <section key={code} aria-label={name}>
            <h2>
              <RegionMark code={code} size={18} />
              {name}
            </h2>
            {!teams.length && (
              <p>{text("Chưa có đội nào có thành tích trong năm này", "No team took a place that counts this year")}</p>
            )}
            <ol>
              {shown.map((team) => (
                <li key={team.id}>
                  <button
                    type="button"
                    className="tm-row"
                    aria-pressed={team.id === chosen}
                    onClick={() => onChoose(team.id === chosen ? null : team.id)}
                  >
                    <TeamRow team={team} among={teams} />
                  </button>
                </li>
              ))}
            </ol>
            {shown.length < teams.length && (
              <button type="button" className="tm-all" onClick={() => onLand(code)}>
                {text(`Xem cả ${teams.length} đội`, `See all ${teams.length} teams`)}
              </button>
            )}
          </section>
        )
      })}
    </aside>
  )
}
