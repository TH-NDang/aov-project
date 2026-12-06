import { useMemo, useRef, useState, type CSSProperties } from "react"
import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { dayKeyInZone, useUserTimeZone } from "@aov/ui/lib/time-zone"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { PeekHint } from "../../../components/peek-corner"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { bracketTeams, journeyEnd, teamJourney, type JourneyStop } from "../../../lib/bracket-journey"
import {
  bracketRoundName,
  laneName,
  laneRoundName,
  roundWeight,
  type BracketLayout,
  type BracketLink,
  type BracketNode,
} from "../../../lib/bracket-model"
import { matchNumbers } from "../../../lib/bracket-numbers"
import { stageDrawing } from "../../../lib/bracket-rounds"
import { matchWinner } from "../../../lib/competition-model"
import { playDay } from "../../../lib/match-days"
import { stageName } from "../../../lib/match-labels"
import type { CompetitionMatch } from "../../../lib/match-model"
import { placesBefore, type TablePlace } from "../../../lib/place-zones"
import { useEntryState } from "../../../lib/use-entry-state"
import { useGlanceSheet } from "../../../lib/use-glance-sheet"
import { useNow } from "../../../lib/use-now"
import { useSidewaysPlace } from "../../../lib/use-sideways-place"
import { JourneyStrip, JourneyTrail, useCardWidth } from "./bracket-journey"
import { BestOf } from "../../../components/abbr"
import { BracketMatch } from "./bracket-node"
import { DaysWhen } from "./day-when"
import { MatchPeek } from "./match-peek"
import { roundAnchor, stageAnchor } from "./standings-anchors"
import { TeamFollow } from "./team-follow"
import "./bracket.css"

/** The measures of the drawing in pixels; the width of a card follows the room there is, so it lives in the sheet. */
const TOP = 24
const CARD = 94
const ROW = CARD + 18
const HEAD = 46
const LANE = 34
const GAP = 36

/**
 * The top edge of a card. Where the bracket has two lanes each starts under its name, the lower one lower by the room
 * the name and its headings take; the final stands between the two.
 */
function topOf(node: Pick<BracketNode, "lane" | "row">, laned: boolean) {
  const lane = !laned
    ? 0
    : node.lane === "lower"
      ? 2 * LANE + HEAD
      : node.lane === "final"
        ? LANE + (LANE + HEAD) / 2
        : LANE
  return HEAD + node.row * ROW + lane + (node.lane === "place" ? HEAD : 0)
}

const left = (column: number) => `calc(${column} * (var(--bracket-card) + ${GAP}px))`

/**
 * One heading per round: over the first card of its column, or over the final wherever it stands; with the best-of
 * counts of its matches and the days they are played in the reader's zone, as the organizer's sheet heads a round.
 */
function headings(layout: BracketLayout, laned: boolean, timeZone: string) {
  const found = new Map<string, { node: BracketNode; top: number; bestOf: Set<number>; days: Set<string> }>()
  for (const node of layout.nodes) {
    const key = `${node.lane}:${node.column}`
    const alone = node.lane === "final" || node.lane === "place"
    const start = layout.lanes.find((lane) => lane.key === node.lane)?.row ?? node.row
    const top = topOf(alone ? node : { ...node, row: start }, laned) - HEAD
    const known = found.get(key) ?? { node, top, bestOf: new Set<number>(), days: new Set<string>() }
    known.top = Math.min(known.top, top)
    known.bestOf.add(node.entry.match.bestOf)
    const day = playDay(node.entry, timeZone)
    if (day) known.days.add(day)
    found.set(key, known)
  }
  return [...found]
}

/** The way from a match to the one its winner plays next: a straight run, then a turn in the gap before it. */
function Connector({ link, laned }: { link: BracketLink; laned: boolean }) {
  // A connector leaves the middle of the teams' rows and arrives level with the row of its side.
  const from = topOf(link.from, laned) + TOP + (CARD - TOP) / 2
  const to = topOf(link.to, laned) + TOP + ((CARD - TOP) / 4) * (link.side === "a" ? 1 : 3)
  const top = Math.min(from, to)
  const height = Math.abs(to - from)
  const turn = GAP / 2
  // A match decided sends its winner on: that way is drawn in the colour of a win.
  const won = link.from.winner != null || undefined
  return (
    <>
      {link.to.column - link.from.column > 1 && (
        <span
          data-won={won}
          className="tn-link-run"
          style={{
            top: from,
            left: `calc(${left(link.from.column)} + var(--bracket-card))`,
            width: `calc(${link.to.column - link.from.column - 1} * (var(--bracket-card) + ${GAP}px))`,
          }}
        />
      )}
      <svg
        className="tn-link"
        data-won={won}
        width={GAP}
        height={height + 2}
        style={{ top: top - 1, left: `calc(${left(link.to.column)} - ${GAP}px)` }}
        aria-hidden="true"
      >
        <path d={`M0 ${from - top + 1}H${turn}V${to - top + 1}H${GAP}`} />
      </svg>
    </>
  )
}

/** Whether a bracket has a lower lane, which the headings and the cards make room for. */
const laned_ = (layout: BracketLayout) => layout.lanes.some((lane) => lane.key === "lower")

/** The first column with a match still to be decided; a bracket that is over starts at its first round. */
function currentColumn(layout: BracketLayout) {
  const open = layout.nodes.filter((node) => matchWinner(node.entry) == null)
  return open.length && open.length < layout.nodes.length ? Math.min(...open.map((node) => node.column)) : 0
}

/** For each match the teams that play their first one in it, with the place they brought from the table before. */
function firstPlaces(layout: BracketLayout, teams: string[], places: Map<string, TablePlace>) {
  const first = new Map<BracketNode, Map<string, TablePlace>>()
  for (const team of teams) {
    const place = places.get(team)
    const node = place && teamJourney(layout, team)[0]?.node
    if (node) first.set(node, new Map([...(first.get(node) ?? []), [team, place]]))
  }
  return first
}

/**
 * A stage without a table read from left to right: every match level with those that feed it and tied to them, or one
 * round beside the other where none does. Pointing at a team lights its way through them, and following it keeps it lit
 * with the way in words below. On a narrow screen it scrolls sideways and opens at the round played now.
 */
export function Bracket({
  view,
  stage,
  followed,
  hinted = null,
}: {
  view: CompetitionView
  stage: CompetitionStage
  /** The team the page follows; left out, the bracket offers its own teams and keeps the one chosen. */
  followed?: string | null
  /** The team the page points at. */
  hinted?: string | null
}) {
  const { text, languageTag } = useStreamLocale()
  const layout = useMemo(() => stageDrawing(view, stage), [view, stage])
  const numbers = useMemo(() => matchNumbers(layout), [layout])
  const timeZone = useUserTimeZone()
  const today = dayKeyInZone(useNow(), timeZone)
  const heads = headings(layout, laned_(layout), timeZone)
  const laned = laned_(layout)
  const teams = useMemo(() => bracketTeams(layout), [layout])
  const first = useMemo(() => firstPlaces(layout, teams, placesBefore(view, stage.code)), [layout, teams, view, stage])
  const [pointed, setPointed] = useState<string | null>(null)
  const [kept, setKept] = useEntryState<string | null>(`bracket team:${stage.code}`, null)
  // The page may follow a team that does not play here.
  const known = (id: string | null) => (id && teams.includes(id) ? id : null)
  const chosen = followed === undefined ? kept : known(followed)
  const team = pointed ?? known(hinted) ?? chosen
  const stops = useMemo(() => (team ? teamJourney(layout, team) : []), [layout, team])
  const stopOf = new Map<BracketNode, number>(stops.map((stop, index) => [stop.node, index + 1]))
  const sheet = useGlanceSheet<CompetitionMatch>()
  const compact = usePageLayout() === "compact"
  const { plan, card } = useCardWidth(layout.columns, GAP)
  const scroller = useRef<HTMLDivElement>(null)
  // Back from a match the bracket stands where it was left; a first visit opens it at the round being played.
  useSidewaysPlace(
    scroller,
    `bracket place:${stage.code}`,
    (row) => {
      const column = currentColumn(layout)
      const inner = row.firstElementChild
      return inner && column > 0 ? (inner.scrollWidth / layout.columns) * column - 24 : null
    },
    layout,
  )
  const follow = (target: EventTarget | null) =>
    setPointed(target instanceof Element ? (target.closest("[data-team]")?.getAttribute("data-team") ?? null) : null)
  const height = Math.max(...layout.nodes.map((node) => topOf(node, laned) + CARD))
  const finalSide = layout.nodes.some((node) => node.lane === "final") ? `calc(var(--bracket-card) + ${GAP}px)` : 0
  const name = stageName(stage.name)
  return (
    <>
      {followed === undefined && teams.length > 1 && (
        <div className="tn-bracket-teams">
          <TeamFollow view={view} teams={teams} followed={chosen} onFollow={setKept} onPoint={setPointed} />
        </div>
      )}
      <div
        ref={scroller}
        id={stageAnchor(stage.code)}
        className="tn-bracket"
        tabIndex={0}
        role="group"
        aria-label={layout.links.length ? text(`Nhánh đấu ${name}`, `${name} bracket`) : name}
      >
        <div
          ref={plan}
          className="tn-bracket-plan"
          data-follow={team != null || undefined}
          style={{ "--bracket-columns": layout.columns, height } as CSSProperties}
          onPointerOver={(event) => event.pointerType === "mouse" && follow(event.target)}
          onPointerLeave={() => setPointed(null)}
        >
          {laned &&
            layout.lanes.flatMap(({ key, row }) => {
              const named = laneName(key, languageTag)
              if (!named) return []
              // The name runs to the column of the final, whose ways in stay clear of it.
              const top = topOf({ lane: key, row }, laned) - HEAD - LANE
              return [
                <p key={key} className="tn-bracket-lane" style={{ top, right: finalSide }}>
                  <span>{named}</span>
                </p>,
              ]
            })}
          {heads.map(([key, { node, top, bestOf, days }]) => (
            <h3
              key={key}
              id={roundAnchor(stage.code, node.round)}
              tabIndex={-1}
              className="tn-bracket-title"
              data-weight={roundWeight(node.round) ?? undefined}
              style={{ left: left(node.column), top }}
            >
              <span>
                {roundWeight(node.round) === "final" && <StreamIcon name="trophy" size={15} />}
                {laned ? laneRoundName(node.round, languageTag) : bracketRoundName(node.round, languageTag)}
              </span>
              <small>
                {[...bestOf]
                  .sort((x, y) => x - y)
                  .map((games) => (
                    <BestOf key={games} games={games} />
                  ))}
                {days.size > 0 && (
                  <span>
                    <DaysWhen days={[...days]} today={today} />
                  </span>
                )}
              </small>
            </h3>
          ))}
          {layout.links.map((link) => (
            <Connector key={`${link.from.entry.match.key}:${link.to.entry.match.key}`} link={link} laned={laned} />
          ))}
          {team && (
            <JourneyTrail
              key={team}
              stops={stops}
              end={journeyEnd(layout, stops)}
              measures={{
                card,
                gap: GAP,
                height: CARD,
                head: TOP,
                top: (stop: JourneyStop) => topOf(stop.node, laned),
              }}
            />
          )}
          {layout.nodes.map((node) => (
            <BracketMatch
              key={node.entry.match.key}
              node={node}
              place={{ left: left(node.column), top: topOf(node, laned) }}
              team={team}
              stop={stopOf.get(node)}
              anchor={roundAnchor(stage.code, node.round)}
              places={first.get(node)}
              numbers={numbers}
              oneDay={(heads.find(([key]) => key === `${node.lane}:${node.column}`)?.[1].days.size ?? 0) <= 1}
              onPeek={compact ? sheet.show : undefined}
            />
          ))}
        </div>
      </div>
      <PeekHint alone />
      {chosen && <JourneyStrip view={view} layout={layout} teamId={chosen} stops={teamJourney(layout, chosen)} />}
      {compact && (
        <PublicDrawer {...sheet.root}>
          <PublicDrawerContent title={text("Xem nhanh trận đấu", "Match at a glance")} {...sheet.content}>
            {sheet.shown && <MatchPeek entry={sheet.shown} />}
          </PublicDrawerContent>
        </PublicDrawer>
      )}
    </>
  )
}
