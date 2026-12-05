import { useMemo } from "react"
import { useSearchParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { codeName, STAGE_FORMAT_NAMES } from "../../../lib/competition-model"
import { gameFeed } from "../../../lib/game-feed"
import { stageName } from "../../../lib/match-labels"
import { shownStages, teamOrder } from "../../../lib/standings-order"
import { lineupsQuery } from "../../../lib/tournament-api"
import { swissMap } from "../../../lib/swiss-map"
import { useHeldPlace } from "../../../lib/use-held-place"
import { useAskedStage } from "./asked-stage"
import { Bracket } from "./bracket"
import { FinalRanking } from "./final-ranking"
import { useStandingsAddress } from "./standings-address"
import { StandingsStage } from "./standings-stage"
import { Section } from "./section"
import { SwissMap } from "./swiss-map"

/**
 * A stage with no table: a stage played on records as its organizer's sheet of rounds and records, any other as its
 * bracket.
 */
function StagePath({
  view,
  stage,
  followed,
}: {
  view: CompetitionView
  stage: CompetitionStage
  followed: string | null
}) {
  const map = useMemo(() => swissMap(view, stage), [view, stage])
  if (map) return <SwissMap view={view} stage={stage} map={map} />
  return <Bracket view={view} stage={stage} followed={followed} hinted={null} />
}

/**
 * Every stage with its table or its bracket, or the one the schedule's filter picks. One team can be followed through
 * them all, as the schedule's filter of teams chooses it; the address says which.
 */
export function CompetitionStandings({ view }: { view: CompetitionView }) {
  const { text } = useStreamLocale()
  const { team, follow } = useStandingsAddress()
  const [params] = useSearchParams()
  const lineups = useQuery(lineupsQuery(view.id))
  const feed = useMemo(() => (lineups.data?.games.length ? gameFeed(view, lineups.data) : null), [view, lineups.data])
  const every = useMemo(() => shownStages(view), [view])
  const picked = params.get("stage")
  const shown = every.some(({ stage }) => stage.code === picked)
    ? every.filter(({ stage }) => stage.code === picked)
    : every
  const teams = useMemo(() => teamOrder(view, every), [view, every])
  const followed = team && teams.includes(team) ? team : null
  // The way of the team appears under the bracket, over the row that was pressed.
  const hold = useHeldPlace(followed)
  const toggle = (id: string, row: Element) => {
    hold(row)
    follow(followed === id ? null : id)
  }
  useAskedStage()
  if (!shown.length)
    return (
      <div className="hub-state">
        <h2>{text("Giải chưa có bảng xếp hạng hoặc nhánh đấu", "The tournament has no standings or bracket yet")}</h2>
        <p>
          {text(
            "Bảng xếp hạng và nhánh đấu sẽ xuất hiện khi giải có lịch thi đấu.",
            "Standings and brackets appear once the tournament has a schedule.",
          )}
        </p>
      </div>
    )
  const first = shown.find(({ stepped }) => stepped)?.stage.code
  return (
    <div className="tn-stack">
      {shown.map(({ stage, table, stepped }) =>
        table ? (
          <StandingsStage
            key={stage.code}
            view={view}
            stage={stage}
            table={table}
            stepped={stepped}
            first={stage.code === first}
            feed={feed}
            followed={followed}
            hinted={null}
            onFollow={toggle}
          />
        ) : (
          <Section
            key={stage.code}
            title={stageName(stage.name)}
            note={codeName(STAGE_FORMAT_NAMES, stage.format, text)}
          >
            <StagePath view={view} stage={stage} followed={followed} />
          </Section>
        ),
      )}
      <FinalRanking view={view} />
    </div>
  )
}
