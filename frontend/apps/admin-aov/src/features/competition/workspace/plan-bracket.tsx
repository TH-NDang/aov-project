import { useEffect, useRef, type CSSProperties, type ReactNode } from "react"
import type { CompetitionStage, PlannedMatch } from "@aov/community-contracts"
import {
  bracketGrid,
  matchNumbers,
  roundsGrid,
  roundWeight,
  type BracketLayout,
  type BracketLink,
  type BracketNode,
} from "@aov/community-contracts/bracket-layout"
import { bracketLaneName, bracketRoundName, matchResult, roundInLane } from "@aov/community-contracts/bracket-results"
import { Trophy } from "lucide-react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@aov/ui/components/tooltip"
import { localeText } from "@aov/ui/lib/locale-text"
import { dayKeyInZone, formatInZone } from "@aov/ui/lib/time-zone"
import { cn } from "@aov/ui/lib/utils"
import { TeamLogo } from "@/features/esports/components/primitives"
import { daySpan } from "../schedule/round-box-grid"
import { slotText } from "./model"
import type { Workspace } from "./parts"
import { resultLogo, resultName, resultScore, sideResult } from "./result-marks"
import "./plan-bracket.css"

const say = localeText("vi-VN")

/** The measures of the drawing in pixels, those of Stream's; the width of a card follows the room there is. */
const TOP = 24
const CARD = 94
const ROW = CARD + 18
const HEAD = 46
const LANE = 34
const GAP = 36

type Node = BracketNode<PlannedMatch>

/**
 * The top edge of a card. Where the bracket has two lanes each starts under its name, the lower one lower by the room
 * the name and its headings take; the final stands between the two.
 */
function topOf(node: Pick<Node, "lane" | "row">, laned: boolean) {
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

const dayOf = (match: PlannedMatch, timeZone: string) =>
  match.scheduledAt ? dayKeyInZone(match.scheduledAt, timeZone) : (match.day ?? "")

/** One heading per round: over the first card of its column, or over the final wherever it stands. */
function headings(layout: BracketLayout<PlannedMatch>, laned: boolean, timeZone: string) {
  const found = new Map<string, { node: Node; top: number; bestOf: Set<number>; days: Set<string> }>()
  for (const node of layout.nodes) {
    const key = `${node.lane}:${node.column}`
    const alone = node.lane === "final" || node.lane === "place"
    const start = layout.lanes.find((lane) => lane.key === node.lane)?.row ?? node.row
    const top = topOf(alone ? node : { ...node, row: start }, laned) - HEAD
    const known = found.get(key) ?? { node, top, bestOf: new Set<number>(), days: new Set<string>() }
    known.top = Math.min(known.top, top)
    known.bestOf.add(node.match.bestOf)
    const day = dayOf(node.match, timeZone)
    if (day) known.days.add(day)
    found.set(key, known)
  }
  return [...found]
}

/** The way from a match to the one its winner plays next: a straight run, then a turn in the gap before it. */
function Connector({ link, laned }: { link: BracketLink<PlannedMatch>; laned: boolean }) {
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
          className="adm-bracket-run"
          data-won={won}
          style={{
            top: from,
            left: `calc(${left(link.from.column)} + var(--bracket-card))`,
            width: `calc(${link.to.column - link.from.column - 1} * (var(--bracket-card) + ${GAP}px))`,
          }}
        />
      )}
      <svg
        className="adm-bracket-link"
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

const isElimination = (stage: CompetitionStage) =>
  stage.format === "SINGLE_ELIMINATION" || stage.format === "DOUBLE_ELIMINATION"

/**
 * An elimination stage drawn as Stream draws it: the same columns, rows, round names and match numbers, read from the
 * plan's winner and loser slots so unresolved sides stay readable. A card picks its match for the editor.
 */
export function PlanBracket({
  ws,
  stage,
  matches,
  selected,
  onSelect,
}: {
  ws: Workspace
  stage: CompetitionStage
  matches: PlannedMatch[]
  selected: string | null
  onSelect: (key: string) => void
}) {
  const timeZone = ws.plan.timezone
  const result = (match: PlannedMatch) => matchResult(match, ws.resolved.get(match.key))
  const linked = matches.some((match) => match.a.matchKey || match.b.matchKey)
  const layout = linked || isElimination(stage) ? bracketGrid(matches, result) : roundsGrid(matches, result)
  const laned = layout.lanes.some((lane) => lane.key === "lower")
  const numbers = matchNumbers(layout)
  const heads = headings(layout, laned, timeZone)
  const height = Math.max(...layout.nodes.map((node) => topOf(node, laned) + CARD))
  const finalSide = layout.nodes.some((node) => node.lane === "final") ? `calc(var(--bracket-card) + ${GAP}px)` : 0
  // Where the bracket is wider than the room, the match picked slides into sight, as Stream opens at the round played now.
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = scroller.current
    const card = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!row || !card) return
    const start = card.offsetLeft - 24
    if (start < row.scrollLeft || card.offsetLeft + card.offsetWidth > row.scrollLeft + row.clientWidth)
      row.scrollLeft = Math.max(0, start)
  }, [selected])
  return (
    <div className="space-y-3">
      {!linked && (
        <p className="type-meta">
          Các trận của giai đoạn này chưa nối suất thắng/thua với nhau, nên sơ đồ đọc nhánh theo đội của từng trận.
        </p>
      )}
      <div ref={scroller} className="adm-bracket" role="group" aria-label={`Nhánh đấu ${stage.name}`}>
        <div className="adm-bracket-plan" style={{ "--bracket-columns": layout.columns, height } as CSSProperties}>
          {laned &&
            layout.lanes.flatMap(({ key, row }) => {
              const named = bracketLaneName(key, say)
              if (!named) return []
              // The name runs to the column of the final, whose ways in stay clear of it.
              const top = topOf({ lane: key, row }, laned) - HEAD - LANE
              return [
                <p key={key} className="adm-bracket-lane" style={{ top, right: finalSide }}>
                  <span>{named}</span>
                </p>,
              ]
            })}
          {heads.map(([key, { node, top, bestOf, days }]) => (
            <h3
              key={key}
              className="adm-bracket-title"
              data-weight={roundWeight(node.round) ?? undefined}
              style={{ left: left(node.column), top }}
            >
              <span>
                {roundWeight(node.round) === "final" && <Trophy aria-hidden className="size-3.5" />}
                {laned ? roundInLane(node.round, say) : bracketRoundName(node.round, say)}
              </span>
              <small>
                {[...bestOf]
                  .sort((x, y) => x - y)
                  .map((games) => (
                    <span key={games}>BO{games}</span>
                  ))}
                {days.size > 0 && <span>{daySpan([...days].sort()[0], [...days].sort().at(-1))}</span>}
              </small>
            </h3>
          ))}
          {layout.links.map((link) => (
            <Connector key={`${link.from.match.key}:${link.to.match.key}`} link={link} laned={laned} />
          ))}
          {layout.nodes.map((node) => (
            <BracketCard
              key={node.match.key}
              ws={ws}
              node={node}
              numbers={numbers}
              oneDay={(heads.find(([key]) => key === `${node.lane}:${node.column}`)?.[1].days.size ?? 0) <= 1}
              selected={selected === node.match.key}
              onSelect={() => onSelect(node.match.key)}
              style={{ left: left(node.column), top: topOf(node, laned) }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

/**
 * A short mark on a card, a match number or a seed, that says what it means when pointed at, as Stream's do. The card
 * stays the control: a press goes on to it.
 */
function Hint({ children, long, more }: { children: ReactNode; long: string; more: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <abbr className="adm-bracket-hint">
          {children}
          <span className="sr-only"> ({long})</span>
        </abbr>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={6} className="grid max-w-64 gap-0.5 text-left">
        <b>{long}</b>
        <span className="font-normal opacity-85">{more}</span>
      </TooltipContent>
    </Tooltip>
  )
}

/** An open side fed by another match, named by that match's number as the organizer's sheet does: the winner of M1. */
function fedBy(match: PlannedMatch, which: "a" | "b", numbers: Map<string, number>) {
  const slot = match[which]
  const number = slot.matchKey ? numbers.get(slot.matchKey) : undefined
  if (number == null || (slot.type !== "WINNER" && slot.type !== "LOSER")) return undefined
  return `${slot.type === "WINNER" ? "Thắng" : "Thua"} M${number}`
}

function BracketCard({
  ws,
  node,
  numbers,
  oneDay,
  selected,
  onSelect,
  style,
}: {
  ws: Workspace
  node: Node
  numbers: Map<string, number>
  /** Whether the heading of its round names a single day, so the card gives the hour alone. */
  oneDay: boolean
  selected: boolean
  onSelect: () => void
  style: CSSProperties
}) {
  const { match } = node
  const timeZone = ws.plan.timezone
  const row = ws.resolved.get(match.key)
  const teams = matchResult(match, row)
  const weight = roundWeight(node.round)
  const number = numbers.get(match.key)
  const when = match.scheduledAt
    ? formatInZone(
        match.scheduledAt,
        timeZone,
        oneDay
          ? { hour: "2-digit", minute: "2-digit" }
          : { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" },
      )
    : match.day
      ? daySpan(match.day)
      : "Chưa có lịch"
  const side = (which: "a" | "b") => {
    const slot = match[which]
    // A seed names its team once the seeds are set, before the backend has put it in the match.
    const seeded = slot.type === "SEED" && slot.seed != null ? ws.plan.playoffSeeds[slot.seed] : undefined
    const id = (which === "a" ? teams.teamA : teams.teamB) ?? seeded ?? null
    const score = which === "a" ? row?.scoreA : row?.scoreB
    const result = sideResult(row, which)
    const team = id ? ws.team(id) : undefined
    const crowned = result === "won" && weight === "final"
    return (
      <span
        className={cn(
          "grid min-w-0 grid-cols-[1.375rem_minmax(0,1fr)_auto] items-center gap-2.5 px-3",
          which === "b" && "border-t",
          result === "won" &&
            (crowned ? "shadow-[inset_3px_0_0_var(--aov-medal-gold)]" : "shadow-[inset_3px_0_0_var(--aov-success)]"),
        )}
      >
        {team ? (
          <TeamLogo team={team} size={22} className={resultLogo(result)} />
        ) : (
          <span className="size-[22px] rounded-md border border-dashed" aria-hidden />
        )}
        <span
          className={cn("type-body min-w-0 truncate", resultName(result), !team && "text-muted-foreground")}
          title={team?.name}
        >
          {slot.type === "SEED" && slot.seed != null && (
            <span className="type-meta mr-1 tabular-nums">
              <Hint long={`Hạt giống ${slot.seed}`} more="Thứ hạng đội mang vào playoff, theo dải Hạt giống phía trên.">
                #{slot.seed}
              </Hint>
            </span>
          )}
          {team?.shortName ?? fedBy(match, which, numbers) ?? slotText(slot, ws.plan, ws.teams)}
          {crowned && (
            <span className="ml-1.5 inline-flex align-[-2px] text-(--aov-medal-gold)" title="Vô địch">
              <Trophy aria-hidden className="size-3.5" />
              <span className="sr-only">Vô địch</span>
            </span>
          )}
        </span>
        <span className={cn("type-body tabular-nums", resultScore(result))}>{score ?? ""}</span>
      </span>
    )
  }
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className="adm-bracket-card"
      data-weight={weight ?? undefined}
      data-open={!match.seriesId || undefined}
      style={style}
    >
      <span className="type-meta flex min-w-0 items-center justify-between gap-2 px-3 pt-0.5 tabular-nums">
        <span className="truncate">{when}</span>
        {number != null && (
          <b className="adm-bracket-code">
            <Hint
              long={`Trận ${number}`}
              more={`Các trận đánh số theo thứ tự đá. "Thắng M${number}" là đội thắng trận này.`}
            >
              M{number}
            </Hint>
          </b>
        )}
      </span>
      {side("a")}
      {side("b")}
    </button>
  )
}
