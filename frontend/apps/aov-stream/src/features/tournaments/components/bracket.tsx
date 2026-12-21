import { useMemo, useRef, useState, type CSSProperties } from "react"
import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { dayKeyInZone, useUserTimeZone } from "@aov/ui/lib/time-zone"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { bracketTeams, journeyEnd, teamJourney, type JourneyStop } from "../../../lib/bracket-journey"
import { bracketRoundName, laneName, laneRoundName, roundWeight, type BracketNode } from "../../../lib/bracket-model"
import { matchNumbers } from "../../../lib/bracket-numbers"
import { stageDrawing } from "../../../lib/bracket-rounds"
import { linkKey, wayLinks } from "../../../lib/bracket-trail"
import { stageName } from "../../../lib/match-labels"
import type { CompetitionMatch } from "../../../lib/match-model"
import { placesBefore } from "../../../lib/place-zones"
import { useEntryState } from "../../../lib/use-entry-state"
import { useGlanceSheet } from "../../../lib/use-glance-sheet"
import { useHeldPlace } from "../../../lib/use-held-place"
import { useNow } from "../../../lib/use-now"
import { useSidewaysPlace } from "../../../lib/use-sideways-place"
import { JourneyStrip, JourneyTrail, useCardWidth } from "./bracket-journey"
import { BestOf } from "../../../components/abbr"
import {
  CARD,
  Connector,
  currentColumn,
  firstPlaces,
  GAP,
  HEAD,
  headings,
  LANE,
  laned_,
  left,
  TOP,
  topOf,
} from "./bracket-drawing"
import { BracketMatch } from "./bracket-node"
import { DaysWhen } from "./day-when"
import { MatchPeek } from "./match-peek"
import { useSideways } from "./sideways-strip"
import { roundAnchor, stageAnchor } from "./standings-anchors"
import { TeamFollow } from "./team-follow"
import "./bracket.css"

/**
 * A stage without a table read from left to right: every match level with those that feed it and tied to them, or one
 * round beside the other where none does. Pointing at a team's place on a card lights its way through them, and pressing
 * it keeps the way lit with the way in words below, which is how a phone sees it; pressing the rest of a card shows the
 * match at a glance. On a narrow screen it scrolls sideways and opens at the round played now.
 */
export function Bracket({
  view,
  stage,
  followed,
  hinted = null,
  onFollow,
}: {
  view: CompetitionView
  stage: CompetitionStage
  /** The team the page follows; left out, the bracket offers its own teams and keeps the one chosen. */
  followed?: string | null
  /** Has the page follow a team, as pressing a team on a card asks; without it no team's place is pressed. */
  onFollow?: (team: string | null) => void
  /** The team the page points at. */
  hinted?: string | null
}) {
  const { text, languageTag } = useStreamLocale()
  const layout = useMemo(() => stageDrawing(view, stage), [view, stage])
  const numbers = useMemo(() => matchNumbers(layout), [layout])
  const compact = usePageLayout() === "compact"
  const laned = laned_(layout)
  const timeZone = useUserTimeZone()
  const today = dayKeyInZone(useNow(), timeZone)
  const heads = headings(layout, laned, timeZone)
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
  const way = wayLinks(stops)
  const sheet = useGlanceSheet<CompetitionMatch>()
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
  useSideways(scroller, layout)
  const keep = followed === undefined ? setKept : onFollow
  // Following a team may grow the page above the bracket, as the schedule's filter names it; the place pressed holds.
  const hold = useHeldPlace(chosen)
  const press =
    keep &&
    ((id: string | null, from: Element) => {
      hold(from)
      keep(id)
    })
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
        data-sideways=""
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
          {/* First, so the bracket's lines, lane names and headings stand over the way where they cross it. */}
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
                    <BestOf key={games} games={games} quiet />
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
            <Connector
              key={linkKey(link.from.entry.match.key, link.to.entry.match.key)}
              link={link}
              laned={laned}
              onWay={way.has(linkKey(link.from.entry.match.key, link.to.entry.match.key))}
            />
          ))}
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
              kept={chosen}
              onFollow={press}
            />
          ))}
        </div>
      </div>
      {chosen && (
        <JourneyStrip
          view={view}
          layout={layout}
          teamId={chosen}
          stops={teamJourney(layout, chosen)}
          onClose={keep && (() => keep(null))}
        />
      )}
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
