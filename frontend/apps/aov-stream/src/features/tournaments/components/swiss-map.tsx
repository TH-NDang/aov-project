import { useEffect, useEffectEvent, useMemo, useRef } from "react"
import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { drawOfRound } from "@aov/community-contracts/draw-links"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useSwissTies } from "@aov/ui/hooks/use-swiss-ties"
import { dayKeyInZone } from "@aov/ui/lib/time-zone"
import { useStreamLocale } from "../../../components/stream-locale"
import { matchWinner } from "../../../lib/competition-model"
import { planZone, type CompetitionMatch } from "../../../lib/match-model"
import { swissPlace, type SwissMap as Map } from "../../../lib/swiss-map"
import { useGlanceSheet } from "../../../lib/use-glance-sheet"
import { useNow } from "../../../lib/use-now"
import { useSidewaysPlace } from "../../../lib/use-sideways-place"
import { DrawMark } from "./draw-player"
import { MatchPeek } from "./match-peek"
import { useSideways } from "./sideways-strip"
import { stageAnchor } from "./standings-anchors"
import { SwissExitFrame, SwissGroupFrame, swissRecord as record } from "./swiss-frames"
import "./swiss-map.css"

/** The draw of a round beside its name, when the organizer's draw of it is known. */
function RoundDraw({ view, stage, round }: { view: CompetitionView; stage: CompetitionStage; round: number }) {
  const draw = drawOfRound(view.content.plan.draws, stage.code, round)
  return draw ? <DrawMark view={view} draw={draw} round={round} /> : null
}

/**
 * A Swiss stage as its organizer's draw sheet lays it out: a column a round, all of one width, each with the groups of
 * the teams that share a record spread down its height, each under its tag, a line for every day it plays and every match
 * with its hour or its score, the records that send teams on or out among them; between the columns the lines that lead
 * each round into the next. Pointing at a match shows it at a glance; on a phone a tap opens that in a sheet, and the
 * columns slide sideways. Back from a match the sheet stands where it was left. A team followed keeps its frames and
 * matches lit while the rest steps back, the frame where it stands now marked and in sight.
 */
export function SwissMap({
  view,
  stage,
  map,
  followed = null,
}: {
  view: CompetitionView
  stage: CompetitionStage
  map: Map
  followed?: string | null
}) {
  const { text } = useStreamLocale()
  const now = useNow()
  const today = dayKeyInZone(now, planZone(view.content.plan))
  const compact = usePageLayout() === "compact"
  const glance = useGlanceSheet<CompetitionMatch>()
  const sheet = useRef<HTMLDivElement>(null)
  const ties = useSwissTies(sheet, map)
  const place = useMemo(() => (followed ? swissPlace(map, followed) : null), [map, followed])
  // The team the sheet last stood for; only a change of team moves the sheet, below.
  const seen = useRef(followed)
  // The round being played: the first with a match still to be won.
  const current = map.columns.findIndex((column) =>
    column.groups.some((group) =>
      group.sittings.some((sitting) => sitting.matches.some((entry) => !matchWinner(entry))),
    ),
  )
  // A first visit opens where the team followed stands now, such as from a shared link, or else at the round being
  // played, when that round is out of sight. A team picked anew glides there from where the sheet stands, below.
  useSidewaysPlace(
    sheet,
    `swiss place:${view.id}`,
    (box) => {
      if (seen.current !== followed) return null
      const at = place ? place.column : current
      const column = box.querySelectorAll<HTMLElement>("[data-column]")[at]
      if (!column || at < 1 || column.offsetLeft + column.offsetWidth <= box.clientWidth) return null
      return column.offsetLeft - parseFloat(getComputedStyle(box).paddingLeft || "0")
    },
    map,
  )
  // A team the sheet does not hold leaves it as it is.
  const lit = place ? followed : null
  const here = (column: number, won: number, lost: number) =>
    place?.column === column && place.record === record(won, lost)
  // A team followed anew brings the round where it stands into sight, where the sheet has slid away from it.
  const bring = useEffectEvent(() => {
    const box = sheet.current
    const column = place && box?.querySelectorAll<HTMLElement>("[data-column]")[place.column]
    if (!box || !column) return
    const left = column.offsetLeft
    if (left >= box.scrollLeft && left + column.offsetWidth <= box.scrollLeft + box.clientWidth) return
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    box.scrollTo({
      left: left - parseFloat(getComputedStyle(box).paddingLeft || "0"),
      behavior: calm ? "instant" : "smooth",
    })
  })
  // Only a change of team moves the sheet: on the way back from a match it stands where it was left.
  useEffect(() => {
    if (seen.current === followed) return
    seen.current = followed
    if (followed) bring()
  }, [followed])
  const onPeek = compact ? glance.show : undefined
  useSideways(sheet, map)
  return (
    <>
      {/* Named by its stage, as a bracket is, so the head's stage and the ways of the tables can open it. */}
      <div
        ref={sheet}
        id={stageAnchor(stage.code)}
        tabIndex={-1}
        className="tn-swiss"
        data-sideways=""
        role="list"
        aria-label={text("Sơ đồ vòng Swiss", "Swiss stage map")}
        data-follow={place ? "" : undefined}
      >
        <svg className="tn-swiss-ties" width={ties.size[0]} height={ties.size[1]} aria-hidden="true">
          {ties.paths.map(({ ends, path }) => (
            <path key={path} d={path} data-ends={ends} />
          ))}
        </svg>
        {map.columns.map((column, index) => (
          <div key={index} className="tn-swiss-column" role="listitem" data-column="">
            <h3>
              <span>
                {column.round ? text(`Lượt ${column.round}`, `Round ${column.round}`) : text("Kết thúc", "End")}
              </span>
              {column.round != null && <RoundDraw view={view} stage={stage} round={column.round} />}
            </h3>
            <div className="tn-swiss-body">
              {column.on.map((exit) => (
                <SwissExitFrame
                  key={record(exit.won, exit.lost)}
                  view={view}
                  exit={exit}
                  followed={lit}
                  here={here(index, exit.won, exit.lost)}
                />
              ))}
              {column.groups.map((group) => (
                <SwissGroupFrame
                  key={record(group.won, group.lost)}
                  view={view}
                  group={group}
                  now={now}
                  today={today}
                  onPeek={onPeek}
                  followed={lit}
                  here={here(index, group.won, group.lost)}
                />
              ))}
              {column.out.map((exit) => (
                <SwissExitFrame
                  key={record(exit.won, exit.lost)}
                  view={view}
                  exit={exit}
                  followed={lit}
                  here={here(index, exit.won, exit.lost)}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      {compact && (
        <PublicDrawer {...glance.root}>
          <PublicDrawerContent title={text("Xem nhanh trận đấu", "Match at a glance")} {...glance.content}>
            {glance.shown && <MatchPeek entry={glance.shown} />}
          </PublicDrawerContent>
        </PublicDrawer>
      )}
    </>
  )
}
