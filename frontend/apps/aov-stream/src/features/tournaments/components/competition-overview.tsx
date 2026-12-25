import type { ReactNode } from "react"
import type { CompetitionStatistics, CompetitionView } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { MatchSpotlight } from "../../../components/match-spotlight"
import { PostSpotlight } from "../../../components/post-spotlight"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionStatus, isElimination, isOver, matchStrip, matchUnderway } from "../../../lib/competition-model"
import type { CompetitionTab } from "../../../lib/competition-tabs"
import type { EventParts } from "../../../lib/event-families"
import { stageName } from "../../../lib/match-labels"
import type { CompetitionMatch } from "../../../lib/match-model"
import { matchSides } from "../../../lib/match-schedule"
import { recordBoard, type RecordBoard as Board } from "../../../lib/record-board"
import { stagePhases, type StagePhase } from "../../../lib/stage-phases"
import { useNow } from "../../../lib/use-now"
import { Bracket } from "./bracket"
import { CompetitionAwards } from "./competition-awards"
import { CompetitionDossier, DossierMain, DossierSide } from "./competition-dossier"
import { EventPartsSection } from "./event-parts"
import { Podium } from "./podium"
import { QualificationSection } from "./qualification-links"
import { RecordBoard } from "./record-board"
import { Section } from "./section"
import { StageJourney } from "./stage-journey"
import { StandingsTable } from "./standings-table"
import { TeamWall } from "./team-wall"
import { TitleChances } from "./title-chances"
import type { StageDoor } from "./phase-meter"
import { TodayMatches } from "./today-matches"
import { TopHeroes } from "./top-heroes"
import "./competition-overview.css"

type Open = (tab: CompetitionTab) => void

/**
 * The match a reader came for: the one on now, or the next one whose teams are known. Of two on now, the one that
 * started last: an older one is often over already, its result not entered yet.
 */
function Spotlight({ matches }: { matches: CompetitionMatch[] }) {
  const { languageTag } = useStreamLocale()
  const now = useNow()
  const open = matchStrip(matches, now, 4, 0).filter(
    (entry) => entry.result?.scoreA == null && matchSides(entry, languageTag).every((side) => side.known),
  )
  const pick = open.filter((entry) => matchUnderway(entry, now)).at(-1) ?? open[0]
  return pick ? <MatchSpotlight entry={pick} /> : null
}

/**
 * Where the stage on now stands, in the form that says it best: the lanes of the records of a stage played on them,
 * the top of its table, or its bracket once its teams are known. A stage nobody has played in yet shows nothing.
 */
function StageNow({
  view,
  phase,
  board,
  open,
}: {
  view: CompetitionView
  phase: StagePhase
  board: Board | null
  open: Open
}) {
  const { text } = useStreamLocale()
  const { stage, played } = phase
  const more = { label: text("Sơ đồ đầy đủ", "Full bracket"), open: () => open("matches") }
  if (board)
    return (
      <Section
        title={stageName(stage.name)}
        note={
          board.done
            ? text(`sau lượt ${board.done}`, `after round ${board.done}`)
            : text("lượt 1 đang đấu", "round 1 under way")
        }
        help={text(
          `Mỗi cột là một thành tích thắng–thua. ${board.need} thắng thì đi tiếp, ${board.need} thua thì bị loại.`,
          `Each column is a win–loss record. ${board.need} wins take a team through, ${board.need} losses put it out.`,
        )}
        more={more}
      >
        <RecordBoard view={view} board={board} />
      </Section>
    )
  if (!played) return null
  const table = view.content.standings.find(({ stageCode }) => stageCode === stage.code)
  if (table)
    return (
      <Section title={stageName(stage.name)} more={more}>
        <StandingsTable view={view} table={table} limit={8} />
      </Section>
    )
  if (!isElimination(stage)) return null
  return (
    <Section title={stageName(stage.name)} more={more}>
      <Bracket view={view} stage={stage} />
    </Section>
  )
}

/**
 * A competition on now or still to come: the match to watch, the day's matches, who may still win it, and where the stage
 * on now stands.
 */
function OnNow({
  view,
  matches,
  open,
  parts,
}: {
  view: CompetitionView
  matches: CompetitionMatch[]
  open: Open
  /** The section of the event's parts. */
  parts: ReactNode
}) {
  const now = useNow()
  const phases = stagePhases(view, now)
  const phase = phases.find(({ state }) => state === "NOW") ?? phases.find(({ state }) => state === "NEXT")
  const board = phase ? recordBoard(view, phase.stage, now) : null
  const compact = usePageLayout() === "compact"
  const begun = matches.some((entry) => entry.result?.scoreA != null)
  const spotlight = <Spotlight matches={matches} />
  const stage = phase && <StageNow view={view} phase={phase} board={board} open={open} />
  // Before anybody has played, the teams say more than a table of zeros.
  const wall = !begun && <TeamWall view={view} open={() => open("teams")} />
  const day = <TodayMatches matches={matches} board={board} stage={phase?.stage.code} open={() => open("matches")} />
  const titles = <TitleChances view={view} matches={matches} />
  const awards = <CompetitionAwards view={view} preview={3} />
  // A phone reads down one column: the match to watch, the day's matches, who may still win, where the stage stands, the
  // event's parts, then what the competition is.
  if (compact)
    return (
      <div className="tn-ongoing" data-column="">
        {spotlight}
        {day}
        {titles}
        {stage}
        {parts}
        {wall}
        {awards}
        <CompetitionDossier view={view} />
      </div>
    )
  return (
    <div className="tn-ongoing">
      <div className="tn-ongoing-main">
        {spotlight}
        {stage}
        {wall}
        <DossierMain view={view} />
      </div>
      <aside className="tn-ongoing-side">
        {day}
        {titles}
        {parts}
        {awards}
        <DossierSide view={view} />
      </aside>
    </div>
  )
}

/**
 * What a reader wants first: on a competition being played, the match to watch, the day's matches and where the stage
 * stands; on a finished one, its podium, how it got there and what it was played with. The other tabs hold each of
 * these in full. A main event lists its parts, such as its wildcard, beside them. Under it, what the competition is:
 * its prize money, format, circuit, facts and crew.
 */
export function CompetitionOverview({
  view,
  matches,
  statistics,
  openTab,
  stages,
  family,
}: {
  view: CompetitionView
  matches: CompetitionMatch[]
  statistics: CompetitionStatistics | null
  openTab: Open
  /** Where a stage opens on the schedule. */
  stages: StageDoor
  /** The main event and its parts, which the main event's overview lists. */
  family: EventParts | null
}) {
  const { text, eventName } = useStreamLocale()
  const { plan } = view.content
  const parts = <EventPartsSection view={view} family={family} />
  const finished = isOver(competitionStatus(view.content))
  if (!matches.length)
    return (
      <div className="tn-summary">
        <div className="hub-state">
          <h2>{text("Lịch thi đấu chưa được công bố", "The schedule has not been announced")}</h2>
          <p>
            {text(
              "Trận đấu và bảng xếp hạng sẽ xuất hiện tại đây khi ban tổ chức công bố.",
              "Matches and standings will appear here once the organizer announces them.",
            )}
          </p>
        </div>
        {plan.entrants.length > 0 && <TeamWall view={view} open={() => openTab("teams")} />}
        {parts}
        <QualificationSection view={view} />
        <PostSpotlight about={`competition:${view.id}`} name={eventName(view.content.tournament.name)} />
        <CompetitionDossier view={view} />
      </div>
    )
  return (
    <div className="tn-summary">
      {finished ? (
        <>
          <Podium view={view} matches={matches} />
          <StageJourney view={view} door={stages} />
          {parts}
        </>
      ) : (
        <OnNow view={view} matches={matches} open={openTab} parts={parts} />
      )}
      <QualificationSection view={view} />
      <PostSpotlight about={`competition:${view.id}`} name={eventName(view.content.tournament.name)} />
      {statistics && <TopHeroes view={view} statistics={statistics} open={() => openTab("stats")} />}
      {finished && <CompetitionAwards view={view} preview={3} wide />}
      {finished && <CompetitionDossier view={view} />}
    </div>
  )
}
