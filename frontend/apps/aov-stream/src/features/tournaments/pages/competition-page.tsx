import { Activity, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useParams, useSearchParams } from "react-router"
import { useArrived } from "@aov/ui/hooks/use-arrived"
import { useQuery } from "@tanstack/react-query"
import type { CompetitionView } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { asksAhead } from "../../../components/on-demand"
import { PageBar } from "../../../components/page-bar"
import { PlaceBar, UpLink, useTournamentsPlace } from "../../../components/place-trail"
import { StreamShell } from "../../../components/stream-shell"
import { PageSkeleton } from "../../../components/page-skeleton"
import { EntityFollowButton } from "../../../components/entity-follow"
import { StreamShareButton } from "../../../components/stream-share-button"
import { StreamIcon, type StreamIconName } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { heroesRepeat } from "../../../lib/competition-model"
import { freshTab, type CompetitionTab } from "../../../lib/competition-tabs"
import { competitionMatches, type CompetitionMatch } from "../../../lib/match-model"
import { shortCompetitionName } from "../../../lib/season-name"
import { competitionQuery, statisticsQuery } from "../../../lib/tournament-api"
import { AskedStage, showStage, stageAsk } from "../components/asked-stage"
import { CompetitionHead } from "../components/competition-head"
import { CompetitionOverview } from "../components/competition-overview"
import { CompetitionSchedule } from "../components/competition-schedule"
import { CompetitionTeams } from "../components/competition-teams"
import { ScheduleHead } from "../components/schedule-head"
import { StandingsTab, StatisticsTab, TAB_PARTS, TabSkeleton, useTabsAhead } from "../components/on-demand-tabs"
import type { StageAsk } from "../components/asked-stage"
import { SeasonSwitch } from "../components/season-switch"
import { EventPartRow, useEventParts } from "../components/event-parts"
import { MatchGlances } from "../components/match-glances"
import { NameGlances } from "../components/name-glances"
import { SectionNav } from "../components/section-nav"
import type { StageDoor } from "../components/phase-meter"
import { StreamHead } from "../../../components/stream-head"
import { STREAM_SITE_NAME } from "../../../lib/stream-head"
import "./competition-page.css"

type TabName = readonly [vi: string, en: string]

/** The tabs of a competition, each named in Vietnamese and in English, with its icon and its name on a phone. */
const TABS: readonly [CompetitionTab, TabName, StreamIconName, TabName?][] = [
  ["overview", ["Tổng quan", "Overview"], "home"],
  ["matches", ["Lịch thi đấu", "Schedule"], "bracket", ["Lịch", "Schedule"]],
  ["stats", ["Thống kê", "Stats"], "table"],
  ["teams", ["Đội", "Teams"], "shield"],
]

/**
 * The tab in the address, and a way to open another one from the page, which then moves the focus to it. A stage of
 * the head opens on the schedule's bracket, which brings it into view; where that is open already, it is only scrolled
 * to.
 */
function useTabs() {
  const [params, setParams] = useSearchParams()
  const requested = params.get("tab")
  // The standings and the bracket stand on the schedule's tab now, so their old addresses open it; the facts of the
  // old Info tab stand under the overview, which its address opens.
  const addressed =
    requested === "bracket" || requested === "standings"
      ? "matches"
      : (TABS.find(([key]) => key === requested)?.[0] ?? "overview")
  // A tab chosen on the page shows at once, ahead of the address: the router redraws a new address in the background,
  // which would hold the old tab on screen until every part of the page had been drawn again. Once the address has
  // caught up, it leads again, so the browser's back and forward move between tabs as before.
  const [chosen, setChosen] = useState<CompetitionTab | null>(null)
  if (chosen && chosen === addressed) setChosen(null)
  const tab = chosen ?? addressed
  const focus = useRef<CompetitionTab | null>(null)
  const [asked] = useState(stageAsk)
  // The ways to change the tab stay the same from one tab to the next, so the tabs kept drawn need not be drawn again
  // when another opens: they read the address's latest setter and tab when they are used.
  const latest = useRef({ setParams, board: tab === "matches" })
  useLayoutEffect(() => {
    latest.current = { setParams, board: tab === "matches" }
  })
  const setTab = useCallback(
    (next: CompetitionTab) => {
      asked.ask(null)
      setChosen(next)
      latest.current.setParams((current) => freshTab(current, next))
    },
    [asked],
  )
  const openTab = useCallback(
    (next: CompetitionTab) => {
      focus.current = next
      setTab(next)
    },
    [setTab],
  )
  const href = `?${freshTab(params, "matches")}`
  const stages = useMemo<StageDoor>(
    () => ({
      href,
      open: (stage) => {
        if (latest.current.board) return showStage(stage, true)
        setTab("matches")
        asked.ask(stage)
      },
    }),
    [href, setTab, asked],
  )
  return { tab, setTab, openTab, focus, asked, stages }
}

/**
 * The tabs of a competition in one row, which keeps the open one in view and takes the focus it is asked to. On a
 * phone each has its icon over a short name, so all of them fit the width.
 */
function Tabs({
  tab,
  tabs,
  setTab,
  focus,
  compact,
}: Pick<ReturnType<typeof useTabs>, "tab" | "setTab" | "focus"> & { tabs: typeof TABS; compact: boolean }) {
  const { text } = useStreamLocale()
  const row = useRef<HTMLElement>(null)
  useEffect(() => {
    const button = row.current?.querySelector<HTMLElement>("[aria-current]")
    if (!row.current || !button) return
    row.current.scrollLeft = button.offsetLeft - (row.current.clientWidth - button.offsetWidth) / 2
    if (focus.current === tab) button.focus()
    focus.current = null
  }, [tab, focus])
  return (
    <nav
      ref={row}
      className="cp-tabs tn-comp-tabs"
      data-flush=""
      data-icons={compact || undefined}
      aria-label={text("Nội dung giải đấu", "Tournament content")}
    >
      {tabs.map(([key, label, icon, short]) => {
        const part = TAB_PARTS[key]
        const name = compact && short ? short : label
        return (
          <button
            key={key}
            aria-current={tab === key ? "page" : undefined}
            onClick={() => setTab(key)}
            {...(part && asksAhead(part))}
          >
            {compact && <StreamIcon name={icon} size={20} />}
            {text(name[0], name[1])}
          </button>
        )
      })}
    </nav>
  )
}

/*
 * The tabs, each drawn again only when what it shows changes, not when another tab opens: a tab kept drawn behind the
 * open one costs nothing to switch past.
 */
const OverviewPane = memo(CompetitionOverview)
const TeamsPane = memo(CompetitionTeams)
const SchedulePane = memo(function SchedulePane({
  view,
  matches,
  asked,
}: {
  view: CompetitionView
  matches: CompetitionMatch[]
  asked: StageAsk
}) {
  return (
    <AskedStage value={asked}>
      <div className="tn-stack">
        <CompetitionSchedule
          entries={matches}
          board={<StandingsTab view={view} />}
          head={(tools) => <ScheduleHead view={view} tools={tools} />}
        />
      </div>
    </AskedStage>
  )
})
const StatsPane = memo(function StatsPane({ view }: { view: CompetitionView }) {
  return <StatisticsTab view={view} />
})

export function PublicCompetitionPage() {
  const { text, eventName } = useStreamLocale()
  const { id = "" } = useParams()
  const query = useQuery(competitionQuery(id))
  const statistics = useQuery(statisticsQuery(id))
  const { tab: requested, setTab, openTab, focus, asked, stages } = useTabs()
  const tournaments = useTournamentsPlace()
  const compact = usePageLayout() === "compact"
  const head = useRef<HTMLDivElement>(null)
  const page = useRef<HTMLDivElement>(null)
  useTabsAhead(requested, !!query.data, !!statistics.data?.games)
  // What replaces the skeleton fades in rather than jumping into place.
  const arrived = useArrived(!query.data)
  const family = useEventParts(query.data)
  const matches = useMemo(() => (query.data ? competitionMatches([query.data]) : []), [query.data])
  if (!query.data)
    return (
      <StreamShell bar={compact && <PageBar title={text("Giải đấu", "Tournament")} up="/competitions" tucks />}>
        <div className="cp-container">
          {query.isError ? (
            <div className="hub-state" role="alert">
              <h1>{query.error.message}</h1>
              <div className="hub-state-actions">
                <button className="cp-button" onClick={() => void query.refetch()}>
                  {text("Thử lại", "Retry")}
                </button>
                {!compact && (
                  <UpLink className="cp-button" to={tournaments.to}>
                    {text("Về Giải đấu", "Back to Tournaments")}
                  </UpLink>
                )}
              </div>
            </div>
          ) : (
            <PageSkeleton shape="competition" label={text("Đang tải giải đấu…", "Loading tournament…")} />
          )}
        </div>
      </StreamShell>
    )
  const view = query.data
  const { tournament, circuit } = view.content
  // Statistics count published games; a competition without any has no such tab. One that cannot tell yet keeps it.
  // Neither has one whose teams could pick a hero again in a series: its heroes are not counted.
  const counted =
    statistics.data && statistics.data.games > 0 && !heroesRepeat(view.content.plan) ? statistics.data : null
  const opening = requested === "stats" && !statistics.data && !heroesRepeat(view.content.plan)
  const tabs = TABS.filter(([key]) => key !== "stats" || counted || opening)
  const tab = requested === "stats" && !counted && !opening ? "overview" : requested
  const tabRow = <Tabs tab={tab} tabs={tabs} setTab={setTab} focus={focus} compact={compact} />
  // On a phone the page has a bar of its own with the way back, its name choosing another season. A hero, a team or the
  // search of the statistics opens over the page, which stays as it is under it.
  const bar = compact && <PageBar title={<SeasonSwitch view={view} />} up="/competitions" tucks />
  return (
    <StreamShell bar={bar}>
      <StreamHead
        title={`${tournament.name} — ${STREAM_SITE_NAME}`}
        description={text(
          `${tournament.name}: lịch thi đấu, kết quả, bảng xếp hạng và đội tuyển giải Liên Quân Mobile.`,
          `${tournament.name}: schedule, results, standings and teams of the Arena of Valor tournament.`,
        )}
      />
      <MatchGlances>
        <NameGlances view={view}>
          <div ref={page} className="cp-container tn-comp" data-arrived={arrived || undefined}>
            <CompetitionHead
              view={view}
              head={head}
              up={tournaments}
              stages={stages}
              actions={
                <>
                  <StreamShareButton />
                  <EntityFollowButton kind="competitions" id={view.id} name={eventName(tournament.name)} />
                </>
              }
              parts={family && <EventPartRow view={view} family={family} />}
            />
            {compact ? (
              <div className="tn-sticky-tabs" data-under-bar="">
                {tabRow}
              </div>
            ) : (
              <PlaceBar
                head={head}
                up={tournaments}
                name={eventName(shortCompetitionName(view))}
                whole={tournament.name}
                mark={
                  <StreamImage
                    src={tournament.logoUrl}
                    darkSrc={tournament.logoDarkUrl}
                    logo
                    mark={circuitMarkOf(circuit?.code)}
                    name={tournament.name}
                    drawn={96}
                  />
                }
                tabs={tabRow}
              />
            )}
            {/*
              Every tab stays drawn: the open one shows, the others wait hidden, drawn while the reader reads the first.
              A tab then opens at once and comes back as it was left, scrolled lists and open folds included.
            */}
            <Activity mode={tab === "overview" ? "visible" : "hidden"}>
              <OverviewPane
                view={view}
                matches={matches}
                statistics={counted}
                openTab={openTab}
                stages={stages}
                family={family}
              />
            </Activity>
            <Activity mode={tab === "matches" ? "visible" : "hidden"}>
              <SchedulePane view={view} matches={matches} asked={asked} />
            </Activity>
            {tabs.some(([key]) => key === "stats") && (
              <Activity mode={tab === "stats" ? "visible" : "hidden"}>
                {counted ? (
                  <StatsPane view={view} />
                ) : statistics.isError && !statistics.isFetching ? (
                  <div className="hub-state" role="alert">
                    <h2>{text("Chưa tải được thống kê", "The statistics could not be loaded")}</h2>
                    <button type="button" className="cp-button" onClick={() => void statistics.refetch()}>
                      {text("Thử lại", "Retry")}
                    </button>
                  </div>
                ) : (
                  <TabSkeleton label={text("Đang tải thống kê…", "Loading statistics…")} />
                )}
              </Activity>
            )}
            <Activity mode={tab === "teams" ? "visible" : "hidden"}>
              <TeamsPane view={view} />
            </Activity>
            {/* Drawn again for each tab, whose parts it lists; the hidden tabs' parts are not drawn. */}
            <SectionNav key={tab} root={page} />
          </div>
        </NameGlances>
      </MatchGlances>
    </StreamShell>
  )
}
