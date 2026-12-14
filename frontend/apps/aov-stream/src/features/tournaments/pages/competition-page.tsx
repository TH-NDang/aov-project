import { useEffect, useRef, useState } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router"
import { useArrived } from "@aov/ui/hooks/use-arrived"
import { useQuery } from "@tanstack/react-query"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { asksAhead } from "../../../components/on-demand"
import { PageBar } from "../../../components/page-bar"
import { PlaceBar, PlaceTrail, useSections, type Place } from "../../../components/place-trail"
import { StreamShell } from "../../../components/stream-shell"
import { PageSkeleton } from "../../../components/page-skeleton"
import { EntityFollowButton } from "../../../components/entity-follow"
import { StreamIcon, type StreamIconName } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { freshTab, type CompetitionTab } from "../../../lib/competition-tabs"
import { competitionMatches } from "../../../lib/match-model"
import { statsHref, statsPlace } from "../../../lib/statistics-routes"
import { competitionQuery, statisticsQuery } from "../../../lib/tournament-api"
import { AskedStage, showStage, stageAsk } from "../components/asked-stage"
import { CompetitionHead } from "../components/competition-head"
import { CompetitionOverview } from "../components/competition-overview"
import { CompetitionSchedule } from "../components/competition-schedule"
import { CompetitionTeams } from "../components/competition-teams"
import { ScheduleHead } from "../components/schedule-head"
import { StandingsTab, StatisticsTab, TAB_PARTS, TabSkeleton, useTabsAhead } from "../components/on-demand-tabs"
import { SeasonSwitch } from "../components/season-switch"
import { StatsTitle } from "../components/stats-trail"
import { EventPartRow, useEventParts } from "../components/event-parts"
import { MatchGlances } from "../components/match-glances"
import { NameGlances } from "../components/name-glances"
import { SectionNav } from "../components/section-nav"
import type { StageDoor } from "../components/phase-meter"
import { StreamHead } from "../../../components/stream-head"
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
  const tab =
    requested === "bracket" || requested === "standings"
      ? "matches"
      : (TABS.find(([key]) => key === requested)?.[0] ?? "overview")
  const focus = useRef<CompetitionTab | null>(null)
  const [asked] = useState(stageAsk)
  const setTab = (next: CompetitionTab) => {
    asked.ask(null)
    setParams((current) => freshTab(current, next))
  }
  const openTab = (next: CompetitionTab) => {
    focus.current = next
    setTab(next)
  }
  const board = tab === "matches"
  const stages: StageDoor = {
    href: `?${freshTab(params, "matches")}`,
    open: (stage) => {
      if (board) return showStage(stage, true)
      setTab("matches")
      asked.ask(stage)
    },
  }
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

export function PublicCompetitionPage() {
  const { text } = useStreamLocale()
  const { id = "" } = useParams()
  const query = useQuery(competitionQuery(id))
  const statistics = useQuery(statisticsQuery(id))
  const { tab: requested, setTab, openTab, focus, asked, stages } = useTabs()
  const { tournaments } = useSections()
  const compact = usePageLayout() === "compact"
  const head = useRef<HTMLDivElement>(null)
  const page = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const [params] = useSearchParams()
  // The name of the hero or team the statistics opened on, for the bar of its phone page.
  const [statsName, setStatsName] = useState("")
  useTabsAhead(requested, !!query.data, !!statistics.data?.games)
  // What replaces the skeleton fades in rather than jumping into place.
  const arrived = useArrived(!query.data)
  const family = useEventParts(query.data)
  if (!query.data)
    return (
      <StreamShell bar={compact && <PageBar title={text("Giải đấu", "Tournament")} up="/competitions" />}>
        <div className="cp-container">
          {query.isError ? (
            <>
              {!compact && <PlaceTrail places={[tournaments]} />}
              <div className="hub-state" role="alert">
                <h1>{query.error.message}</h1>
                <button className="cp-button" onClick={() => void query.refetch()}>
                  {text("Thử lại", "Retry")}
                </button>
              </div>
            </>
          ) : (
            <PageSkeleton shape="competition" label={text("Đang tải giải đấu…", "Loading tournament…")} />
          )}
        </div>
      </StreamShell>
    )
  const view = query.data
  const { tournament, circuit } = view.content
  // The circuit of a season is told in its head, so the way up goes straight to the tournaments.
  const places: Place[] = [tournaments]
  const matches = competitionMatches([view])
  // Statistics count published games; a competition without any has no such tab. One that cannot tell yet keeps it.
  const counted = statistics.data && statistics.data.games > 0 ? statistics.data : null
  const opening = requested === "stats" && !statistics.data
  const tabs = TABS.filter(([key]) => key !== "stats" || counted || opening)
  const tab = requested === "stats" && !counted && !opening ? "overview" : requested
  const tabRow = <Tabs tab={tab} tabs={tabs} setTab={setTab} focus={focus} compact={compact} />
  // On a phone the page has a bar of its own with the way back, its name choosing another season. A hero or a team of
  // the statistics opens as a page of its own there: its bar leads back to the list it was opened from, and the head
  // and tabs of the competition step aside.
  const stats = tab === "stats" ? statsPlace(params) : null
  const detail = compact && !!stats && !!(stats.hero || stats.team)
  const bar = !compact ? undefined : stats && detail ? (
    <PageBar
      title={statsName || text("Thống kê", "Statistics")}
      back={() => void navigate(statsHref(view.id, { part: stats.part, scope: stats.scope }))}
    />
  ) : (
    <PageBar title={<SeasonSwitch view={view} />} up="/competitions" />
  )
  return (
    <StreamShell bar={bar}>
      <StreamHead
        title={`${tournament.name} — AOV Stream`}
        description={text(
          `${tournament.name}: lịch thi đấu, kết quả, bảng xếp hạng và đội tuyển giải Liên Quân Mobile.`,
          `${tournament.name}: schedule, results, standings and teams of the Arena of Valor tournament.`,
        )}
      />
      <MatchGlances>
        <NameGlances view={view}>
          <div ref={page} className="cp-container tn-comp" data-arrived={arrived || undefined}>
            {!detail && (
              <CompetitionHead
                view={view}
                head={head}
                trail={!compact && <PlaceTrail places={places} current={<SeasonSwitch view={view} />} />}
                stages={stages}
                actions={<EntityFollowButton kind="competitions" id={view.id} name={tournament.name} />}
                parts={family && <EventPartRow view={view} family={family} />}
              />
            )}
            {compact ? (
              !detail && <div className="tn-sticky-tabs">{tabRow}</div>
            ) : (
              <PlaceBar
                head={head}
                places={places}
                name={tournament.name}
                mark={
                  <StreamImage
                    src={tournament.logoUrl}
                    darkSrc={tournament.logoDarkUrl}
                    logo
                    mark={circuitMarkOf(circuit?.code)}
                    name={tournament.name}
                  />
                }
                tabs={tabRow}
              />
            )}
            {tab === "overview" && (
              <CompetitionOverview
                view={view}
                matches={matches}
                statistics={counted}
                openTab={openTab}
                stages={stages}
                family={family}
              />
            )}
            {tab === "matches" && (
              <AskedStage value={asked}>
                <div className="tn-stack">
                  <CompetitionSchedule
                    entries={matches}
                    board={<StandingsTab view={view} />}
                    head={(tools) => <ScheduleHead view={view} tools={tools} />}
                  />
                </div>
              </AskedStage>
            )}
            {tab === "stats" &&
              (counted ? (
                <StatsTitle.Provider value={setStatsName}>
                  <StatisticsTab view={view} />
                </StatsTitle.Provider>
              ) : statistics.isError && !statistics.isFetching ? (
                <div className="hub-state" role="alert">
                  <h2>{text("Chưa tải được thống kê", "The statistics could not be loaded")}</h2>
                  <button type="button" className="cp-button" onClick={() => void statistics.refetch()}>
                    {text("Thử lại", "Retry")}
                  </button>
                </div>
              ) : (
                <TabSkeleton label={text("Đang tải thống kê…", "Loading statistics…")} />
              ))}
            {tab === "teams" && <CompetitionTeams view={view} />}
            <SectionNav root={page} />
          </div>
        </NameGlances>
      </MatchGlances>
    </StreamShell>
  )
}
