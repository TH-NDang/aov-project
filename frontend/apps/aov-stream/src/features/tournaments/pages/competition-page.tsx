import { useEffect, useRef, useState } from "react"
import { useParams, useSearchParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { asksAhead } from "../../../components/on-demand"
import { PlaceBar, PlaceTrail, useSections, type Place } from "../../../components/place-trail"
import { StreamShell } from "../../../components/stream-shell"
import { EntityFollowButton } from "../../../components/entity-follow"
import { StreamIcon, type StreamIconName } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { freshTab, type CompetitionTab } from "../../../lib/competition-tabs"
import { competitionMatches } from "../../../lib/match-model"
import { seasonName } from "../../../lib/season-name"
import { competitionQuery, statisticsQuery } from "../../../lib/tournament-api"
import { AskedStage, showStage, stageAsk } from "../components/asked-stage"
import { CompetitionAwards } from "../components/competition-awards"
import { CompetitionAbout } from "../components/competition-about"
import { CompetitionFacts } from "../components/competition-facts"
import { CompetitionFormat } from "../components/competition-format"
import { CompetitionHead } from "../components/competition-head"
import { CompetitionOverview } from "../components/competition-overview"
import { CompetitionCrew } from "../components/competition-people"
import { boardShown, CompetitionSchedule } from "../components/competition-schedule"
import { CompetitionTeams } from "../components/competition-teams"
import { PrizeBoard } from "../components/prize-board"
import { ScheduleHead } from "../components/schedule-head"
import { Section } from "../components/section"
import { StandingsTab, StatisticsTab, TAB_PARTS, TabSkeleton, useTabsAhead } from "../components/on-demand-tabs"
import { SeasonSwitch } from "../components/season-switch"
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
  ["info", ["Thông tin", "Info"], "info"],
]

/**
 * The tab in the address, and a way to open another one from the page, which then moves the focus to it. A stage of
 * the head opens on the schedule's bracket, which brings it into view; where that is open already, it is only scrolled
 * to.
 */
function useTabs() {
  const [params, setParams] = useSearchParams()
  const requested = params.get("tab")
  // The standings and the bracket stand on the schedule's tab now, so their old addresses open it.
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
  const board = tab === "matches" && boardShown(params)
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
  useTabsAhead(requested, !!query.data, !!statistics.data?.games)
  if (!query.data)
    return (
      <StreamShell>
        <div className="cp-container">
          <PlaceTrail places={[tournaments]} />
          {query.isError ? (
            <div className="hub-state" role="alert">
              <h1>{query.error.message}</h1>
              <button className="cp-button" onClick={() => void query.refetch()}>
                {text("Thử lại", "Retry")}
              </button>
            </div>
          ) : (
            <div
              className="tn-comp-skeleton"
              role="status"
              aria-label={text("Đang tải giải đấu…", "Loading tournament…")}
            >
              <span className="hub-skeleton" data-shape="stage" />
              <span className="hub-skeleton" data-shape="tabs" />
              <span className="hub-skeleton" data-shape="rows" />
            </div>
          )}
        </div>
      </StreamShell>
    )
  const view = query.data
  const { tournament, circuit } = view.content
  const places: Place[] = [
    tournaments,
    ...(circuit ? [{ to: `/pages/${circuit.code}`, name: circuit.name, short: circuit.shortName }] : []),
  ]
  const matches = competitionMatches([view])
  // Statistics count published games; a competition without any has no such tab. One that cannot tell yet keeps it.
  const counted = statistics.data && statistics.data.games > 0 ? statistics.data : null
  const opening = requested === "stats" && !statistics.data
  const tabs = TABS.filter(([key]) => key !== "stats" || counted || opening)
  const tab = requested === "stats" && !counted && !opening ? "overview" : requested
  const tabRow = <Tabs tab={tab} tabs={tabs} setTab={setTab} focus={focus} compact={compact} />
  return (
    <StreamShell>
      <StreamHead
        title={`${tournament.name} — AOV Stream`}
        description={text(
          `${tournament.name}: lịch thi đấu, kết quả, bảng xếp hạng và đội tuyển giải Liên Quân Mobile.`,
          `${tournament.name}: schedule, results, standings and teams of the Arena of Valor tournament.`,
        )}
      />
      <div className="cp-container tn-comp">
        <CompetitionHead
          view={view}
          head={head}
          trail={<PlaceTrail places={places} current={<SeasonSwitch view={view} />} />}
          stages={stages}
          actions={<EntityFollowButton kind="competitions" id={view.id} name={tournament.name} />}
        />
        {compact ? (
          <div className="tn-sticky-tabs">{tabRow}</div>
        ) : (
          <PlaceBar
            head={head}
            places={places}
            name={circuit ? seasonName(tournament.name, circuit.name) : tournament.name}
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
          <CompetitionOverview view={view} matches={matches} statistics={counted} openTab={openTab} />
        )}
        {tab === "matches" && (
          <AskedStage value={asked}>
            <div className="tn-stack">
              <ScheduleHead view={view} />
              <CompetitionSchedule entries={matches} board={<StandingsTab view={view} />} />
            </div>
          </AskedStage>
        )}
        {tab === "stats" &&
          (counted ? (
            <StatisticsTab view={view} />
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
        {tab === "info" && (
          <div className="tn-stack">
            <CompetitionFormat view={view} />
            {(view.content.plan.prizes ?? []).length > 0 && (
              <Section title={text("Tiền thưởng", "Prize money")}>
                <PrizeBoard view={view} />
              </Section>
            )}
            <div className="tn-info-cards">
              <CompetitionAbout view={view} />
              <CompetitionFacts view={view} />
              <CompetitionCrew view={view} />
            </div>
            <CompetitionAwards view={view} preview={8} wide />
          </div>
        )}
      </div>
    </StreamShell>
  )
}
