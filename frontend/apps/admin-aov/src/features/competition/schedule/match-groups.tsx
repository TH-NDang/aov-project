import { useEffect, useRef, useState } from "react"
import { useNavigationType } from "react-router"
import type { PlannedMatch } from "@aov/community-contracts"
import { ChevronDown, ChevronRight, PlayCircle, VideoOff } from "lucide-react"
import { LocalTime } from "@aov/ui/components/local-time"
import { dayKeyInZone, formatInZone } from "@aov/ui/lib/time-zone"
import { cn } from "@aov/ui/lib/utils"
import { TeamLogo } from "@/features/esports/components/primitives"
import { youtubeVideoId } from "@/features/esports/model/vod"
import { hasScore, slotText, type MatchGroup } from "../workspace/model"
import { Chip, type Workspace } from "../workspace/parts"
import { resultLogo, resultName, resultScore, sideResult } from "../workspace/result-marks"

const ROW = "@2xl:grid-cols-[88px_minmax(0,1fr)_72px_minmax(0,1fr)_minmax(0,auto)]"

const shortDay = (value: number, timeZone: string) =>
  formatInZone(value, timeZone, { day: "2-digit", month: "2-digit" })

/** Folds the editor opened or closed, kept for the tab, so coming back shows the list as it was left. */
function useRememberedFolds(name: string) {
  const key = `aov:schedule-folds:${name}`
  const [folds, setFolds] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(key) ?? "{}") as Record<string, boolean>
    } catch {
      return {}
    }
  })
  const change = (next: Record<string, boolean>) => {
    setFolds(next)
    try {
      sessionStorage.setItem(key, JSON.stringify(next))
    } catch {
      // A browser that keeps nothing still folds; it only forgets on the way back.
    }
  }
  return [folds, change] as const
}

export function MatchGroups({
  ws,
  groups,
  focus,
  openAll,
  remember,
  onOpen,
}: {
  ws: Workspace
  groups: MatchGroup[]
  /** The open match, kept in the address. */
  focus?: string
  /** A narrowed list shows every group, so nothing that matched stays folded away. */
  openAll?: boolean
  /** Names the list whose folds are remembered for the tab. */
  remember: string
  onOpen: (key: string) => void
}) {
  const [toggled, setToggled] = useRememberedFolds(`${ws.entry.id}:${remember}`)
  // A link scrolls to the match it names once; Back leaves the scroll where it was.
  const navigation = useNavigationType()
  const [arrivedAt] = useState(() => (navigation === "POP" ? undefined : focus))
  const today = dayKeyInZone(Date.now(), ws.plan.timezone)
  return (
    <div className="space-y-3">
      {groups.map((group, index) => {
        const shown = toggled[group.key] ?? (openAll || index < 2 || group.matches.some((match) => match.key === focus))
        const complete = group.scored === group.matches.length
        const span = Number.isFinite(group.firstAt)
          ? shortDay(group.firstAt, ws.plan.timezone) +
            (Number.isFinite(group.lastAt) &&
            dayKeyInZone(group.lastAt, ws.plan.timezone) !== dayKeyInZone(group.firstAt, ws.plan.timezone)
              ? `–${shortDay(group.lastAt, ws.plan.timezone)}`
              : "")
          : ""
        return (
          <section key={group.key} className="admin-panel @container min-w-0 overflow-hidden">
            <button
              type="button"
              aria-expanded={shown}
              onClick={() => setToggled({ ...toggled, [group.key]: !shown })}
              className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left"
            >
              {/* A narrow card puts the facts under the name, so the status stays beside it. */}
              <span className="flex min-w-0 flex-col gap-0.5 @2xl:flex-row @2xl:flex-wrap @2xl:items-baseline @2xl:gap-x-3">
                <span className="type-section-title">Vòng {group.round}</span>
                <span className="type-meta">{[span, `${group.matches.length} trận`].filter(Boolean).join(", ")}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <Chip tone={complete ? "ok" : "warn"}>
                  {complete ? "Đủ tỷ số" : `${group.scored}/${group.matches.length} có tỷ số`}
                </Chip>
                {shown ? (
                  <ChevronDown className="size-4" aria-hidden />
                ) : (
                  <ChevronRight className="size-4" aria-hidden />
                )}
              </span>
            </button>
            {shown && (
              <div className="border-t">
                {group.matches.map((match) => (
                  <MatchLine
                    key={match.key}
                    ws={ws}
                    match={match}
                    today={today}
                    open={focus === match.key}
                    focused={match.key === arrivedAt}
                    onOpen={() => onOpen(match.key)}
                  />
                ))}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}

function MatchLine({
  ws,
  match,
  today,
  open,
  focused,
  onOpen,
}: {
  ws: Workspace
  match: PlannedMatch
  today: string
  open: boolean
  /** The match a link asked for: it is scrolled into view once. */
  focused?: boolean
  onOpen: () => void
}) {
  const line = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (focused) line.current?.scrollIntoView?.({ block: "center" })
  }, [focused])
  const row = ws.resolved.get(match.key)
  const scored = hasScore(row)
  const record = ws.series.find((entry) => entry.id === match.seriesId)
  const live = ws.published ? ws.published.resolved.find((entry) => entry.key === match.key) : undefined
  const unpublished = !!ws.published && (row?.scoreA ?? null) !== (live?.scoreA ?? null)
  const isToday = !!match.scheduledAt && dayKeyInZone(match.scheduledAt, ws.plan.timezone) === today
  const games = ws.games?.filter((entry) => entry.content.seriesId === match.seriesId).length
  const result = (which: "a" | "b") => sideResult(row, which)
  const side = (which: "a" | "b", mirrored: boolean) => {
    const id = which === "a" ? row?.teamAId : row?.teamBId
    return (
      <span className={cn("flex min-w-0 items-center gap-2.5", mirrored && "flex-row-reverse text-right")}>
        {id ? (
          <TeamLogo team={ws.team(id)} size={28} className={resultLogo(result(which))} />
        ) : (
          <span className="size-7 shrink-0 rounded-md bg-muted" />
        )}
        <span className={cn("type-body truncate", resultName(result(which)), !id && "text-muted-foreground")}>
          {id ? ws.team(id).name : slotText(match[which], ws.plan, ws.teams)}
        </span>
      </span>
    )
  }
  const time = (
    <LocalTime
      value={match.scheduledAt}
      sourceTimeZone={ws.plan.timezone}
      format={{ day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }}
      fallback="Chưa có giờ"
    />
  )
  const marks = (
    <>
      {isToday && <Chip tone="info">Hôm nay</Chip>}
      {unpublished && <Chip tone="warn">Chưa công bố</Chip>}
      {games != null && games > 0 && <Chip>{games} ván</Chip>}
      {youtubeVideoId(record?.content.sourceUrl) ? (
        <PlayCircle className="size-4 text-muted-foreground" role="img" aria-label="Có video" />
      ) : (
        record?.content.videoLost && (
          <VideoOff className="size-4 text-muted-foreground" role="img" aria-label="Không còn video" />
        )
      )}
    </>
  )
  return (
    <button
      ref={line}
      type="button"
      aria-haspopup="dialog"
      onClick={onOpen}
      className={cn(
        "flex w-full min-w-0 items-center gap-3 border-b px-4 py-1.5 text-left last:border-b-0 hover:bg-muted/60",
        open && "bg-muted/60",
      )}
    >
      <span className={cn("hidden min-h-9 min-w-0 flex-1 items-center gap-3 @2xl:grid", ROW)}>
        <span className="type-meta">{time}</span>
        {side("a", true)}
        <span
          className={cn(
            "type-body inline-flex h-7 items-center justify-center rounded-md border px-2 tabular-nums",
            scored ? "bg-muted" : "border-dashed font-semibold text-primary",
          )}
        >
          {scored ? (
            <>
              <span className={resultScore(result("a"))}>{row!.scoreA}</span>&nbsp;:&nbsp;
              <span className={resultScore(result("b"))}>{row!.scoreB}</span>
            </>
          ) : (
            "VS"
          )}
        </span>
        {side("b", false)}
        <span className="flex items-center justify-end gap-1.5">{marks}</span>
      </span>
      <span className="grid min-w-0 flex-1 gap-1.5 py-1 @2xl:hidden">
        <span className="flex flex-wrap items-center gap-2">
          <span className="type-meta">{time}</span>
          {marks}
        </span>
        {(["a", "b"] as const).map((which) => (
          <span key={which} className="flex items-center justify-between gap-3">
            {side(which, false)}
            <span className={cn("type-body tabular-nums", resultScore(result(which)))}>
              {(which === "a" ? row?.scoreA : row?.scoreB) ?? "–"}
            </span>
          </span>
        ))}
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  )
}
