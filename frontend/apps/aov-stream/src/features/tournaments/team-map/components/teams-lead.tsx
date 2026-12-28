import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { RegionMark } from "../../../../components/region-mark"
import { useStreamLocale } from "../../../../components/stream-locale"
import { competitionRegionName } from "../../../../lib/competition-filters"
import { competitionCardsQuery, competitionSceneQuery } from "../../../../lib/tournament-api"
import { useHomeRegion } from "../../../../lib/use-home-region"
import { TEAMS_PATH } from "../../../../lib/people-lists"
import { isLandCode } from "../model/team-influence.ts"
import { LandHelp } from "./influence-help"
import { TeamMap } from "./team-map"
import { TeamRow } from "./team-row"
import { usePlanBook } from "./use-plan-book"
import { usePlans } from "./use-plans"
import "./teams-lead.css"

/** The teams listed beside the picture; a phone shows the first five. */
const LEADING = 8
const FREE = { top: 12, right: 12, bottom: 12, left: 12 }

/**
 * The way into the page of the teams: its map as a picture, on the reader's own country or on Vietnam, beside the teams
 * that hold most of it. The picture opens the page, a team opens there on the map.
 */
export function TeamsLead() {
  const { text, languageTag } = useStreamLocale()
  const cards = useQuery(competitionCardsQuery)
  const scene = useQuery(competitionSceneQuery)
  const book = usePlanBook(cards.data, scene.data)
  const home = useHomeRegion()
  const land = home === undefined ? undefined : isLandCode(home) ? home : "VN"
  const plans = usePlans(land && book, book && book.last, land)
  const teams = (land && book?.teams(book.last).get(land)) || []
  return (
    <div className="tm-lead">
      <Link
        className="tm-lead-map"
        to={TEAMS_PATH}
        aria-label={text("Mở bản đồ đội tuyển", "Open the map of the teams")}
      >
        <TeamMap plans={plans} land={land} insets={FREE} still />
      </Link>
      <div className="tm-lead-list">
        {land && (
          <h3>
            <RegionMark code={land} size={18} />
            {competitionRegionName(land, languageTag)}
            <LandHelp country={competitionRegionName(land, languageTag)} />
          </h3>
        )}
        <ol>
          {teams.slice(0, LEADING).map((team) => (
            <li key={team.id}>
              <Link className="tm-row" to={`${TEAMS_PATH}?region=${land}&team=${team.id}`}>
                <TeamRow team={team} among={teams} />
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
