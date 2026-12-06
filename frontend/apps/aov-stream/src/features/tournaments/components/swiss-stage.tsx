import { useMemo } from "react"
import { useSearchParams } from "react-router"
import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { PeekHint } from "../../../components/peek-corner"
import { useStreamLocale } from "../../../components/stream-locale"
import type { GameFeed } from "../../../lib/game-feed"
import { stageName } from "../../../lib/match-labels"
import { stageMeetings } from "../../../lib/meetings-model"
import { withParam } from "../../../lib/params"
import { recordBoard } from "../../../lib/record-board"
import type { SwissMap as Sheet } from "../../../lib/swiss-map"
import { swissTable } from "../../../lib/swiss-table"
import { useNow } from "../../../lib/use-now"
import { ChoiceTrack } from "./choice-track"
import { Section } from "./section"
import { SwissMap } from "./swiss-map"
import { SwissTable } from "./swiss-table"

/** The address's word for the second view of a Swiss stage; the organizer's sheet is the first and needs none. */
const VIEW = "swiss"

/** The table of a Swiss stage, with its records as they are now. */
function TableView({
  view,
  stage,
  feed,
  followed,
}: {
  view: CompetitionView
  stage: CompetitionStage
  feed: GameFeed | null
  followed: string | null
}) {
  const now = useNow()
  const table = useMemo(() => {
    const board = recordBoard(view, stage, now)
    if (!board) return null
    // Teams level on record and games stand as the service's table of the stage puts them, where it has one.
    const ranks = new Map(
      (view.content.standings.find(({ stageCode }) => stageCode === stage.code)?.rows ?? []).map(({ teamId, rank }) => [
        teamId,
        rank,
      ]),
    )
    return swissTable(view, stage, board, stageMeetings(view, stage.code, feed), (team) => ranks.get(team) ?? Infinity)
  }, [view, stage, feed, now])
  return table && <SwissTable view={view} stage={stage} table={table} followed={followed} />
}

/**
 * A Swiss stage, seen two ways: as its organizer's sheet of rounds and records, first, or as a table of its teams by
 * record with each round's match, as the address asks. The switch keeps the reader's place in the page.
 */
export function SwissStage({
  view,
  stage,
  map,
  feed,
  followed,
}: {
  view: CompetitionView
  stage: CompetitionStage
  map: Sheet
  feed: GameFeed | null
  followed: string | null
}) {
  const { text } = useStreamLocale()
  const [params] = useSearchParams()
  const table = params.get(VIEW) === "table"
  const to = (value: string | null) => ({ search: `?${withParam(params, VIEW, value)}` })
  return (
    <Section
      title={stageName(stage.name)}
      control={
        <ChoiceTrack
          label={text("Cách xem vòng Swiss", "How to see the Swiss stage")}
          size="small"
          replace
          value={table ? "table" : "map"}
          choices={[
            { key: "map", name: text("Sơ đồ", "Sheet"), to: to(null) },
            { key: "table", name: text("Bảng", "Table"), to: to("table") },
          ]}
        />
      }
    >
      {table ? (
        <TableView view={view} stage={stage} feed={feed} followed={followed} />
      ) : (
        <>
          <SwissMap view={view} stage={stage} map={map} followed={followed} />
          <PeekHint alone />
        </>
      )}
    </Section>
  )
}
