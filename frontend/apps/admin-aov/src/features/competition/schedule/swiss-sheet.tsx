import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import type { CompetitionDraw, CompetitionStage, PlannedMatch } from "@aov/community-contracts"
import {
  clockSeconds,
  drawOfRound,
  secondsClock,
  videoStart,
  withVideoStart,
} from "@aov/community-contracts/draw-links"
import { Check, Clapperboard, ExternalLink, Plus, Trash2, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@aov/ui/components/command"
import { Input } from "@aov/ui/components/input"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/popover"
import { useSwissTies } from "@aov/ui/hooks/use-swiss-ties"
import { dayKeyInZone, formatInZone } from "@aov/ui/lib/time-zone"
import { cn } from "@aov/ui/lib/utils"
import { TeamLogo } from "@/features/esports/components/primitives"
import { matchesQuery } from "@/lib/text"
import {
  recordKey,
  withSideTeam,
  type SheetExit,
  type SheetGroup,
  type SheetMatch,
  type SheetSide,
  type SwissSheet,
} from "../model/swiss-sheet"
import type { Workspace } from "../workspace/parts"
import { resultHalf, resultLogo, resultName, resultScore, type SideResult } from "../workspace/result-marks"
import { boxDay, daySpan } from "./round-box-grid"

/** How one side of a line came out, from the winner the sheet worked out. */
const sheetResult = (winner: SheetSide | null | undefined, side: SheetSide): SideResult =>
  winner ? (winner === side ? "won" : "lost") : undefined

/** The most draws a plan keeps, as the overview's list of them allows. */
const MAX_DRAWS = 20

type SheetProps = {
  ws: Workspace
  stage: CompetitionStage
  sheet: SwissSheet
  /** The match open under the sheet, or in a sheet over it on a phone. */
  selected: string | null
  onSelect: (key: string) => void
}

/**
 * A Swiss stage as the organizer's draw sheet lays it out, to fill in as the draws come: a column a round, each with the
 * groups of the teams that share a record and the records that end a team's stage, lines from each group to where its
 * winners and its losers go next. A side still to be drawn is a "+" that lists the teams to put there, those holding
 * the group's record first; a team already there opens the same list to change it. The middle of a line opens the
 * match below. Beside each round's name, the video of its draw, to add with the moment it starts at.
 */
export function SwissSheetView({ ws, stage, sheet, selected, onSelect }: SheetProps) {
  const box = useRef<HTMLDivElement>(null)
  const ties = useSwissTies(box, sheet)
  const timezone = ws.plan.timezone
  // The sheet opens at the round being worked on, the first with a side to draw or a match to win, when it is out of
  // sight; later edits leave it where the editor put it.
  const current = sheet.columns.findIndex((column) =>
    column.groups.some((group) => group.matches.some(({ a, b, winner }) => !a || !b || !winner)),
  )
  useLayoutEffect(() => {
    const list = box.current
    const column = list?.querySelectorAll<HTMLElement>("[data-column]")[current]
    if (!list || !column || current < 1 || column.offsetLeft + column.offsetWidth + 16 <= list.clientWidth) return
    list.scrollLeft = column.offsetLeft
    // Only where the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage.code])
  return (
    <div
      ref={box}
      className="relative overflow-x-auto overscroll-x-contain p-4 max-md:snap-x max-md:snap-mandatory max-md:scroll-px-4"
      role="list"
      aria-label={`Sơ đồ ${stage.name}`}
    >
      <svg
        className="pointer-events-none absolute top-0 left-0"
        width={ties.size[0]}
        height={ties.size[1]}
        aria-hidden="true"
        fill="none"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {ties.paths.map(({ ends, path }) => (
          <path key={path} d={path} stroke={TIE_COLOURS[ends]} />
        ))}
      </svg>
      <div className="relative grid w-max grid-flow-col auto-cols-[15.5rem] items-start gap-x-10">
        {sheet.columns.map((column, index) => {
          const days = column.groups
            .flatMap((group) => group.matches.map(({ match }) => dayOf(match, timezone)))
            .filter((day) => day)
            .sort()
          return (
            <div key={index} className="grid min-w-0 snap-start content-start gap-3" role="listitem" data-column="">
              <div className="flex h-9 items-center justify-between gap-2 border-b">
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="type-section-title whitespace-nowrap">
                    {column.round ? `Lượt ${column.round}` : "Kết thúc"}
                  </span>
                  <span className="type-meta truncate">{daySpan(days[0], days.at(-1))}</span>
                </span>
                {column.round != null && <RoundDraw ws={ws} stage={stage} round={column.round} />}
              </div>
              {column.on.map((exit) => (
                <Exit key={recordKey(exit.won, exit.lost)} ws={ws} exit={exit} />
              ))}
              {column.groups.map((group) => (
                <Group
                  key={recordKey(group.won, group.lost)}
                  ws={ws}
                  sheet={sheet}
                  round={column.round!}
                  group={group}
                  selected={selected}
                  onSelect={onSelect}
                />
              ))}
              {column.out.map((exit) => (
                <Exit key={recordKey(exit.won, exit.lost)} ws={ws} exit={exit} />
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}

const TIE_COLOURS = {
  won: "color-mix(in oklab, var(--aov-success) 60%, var(--border))",
  lost: "color-mix(in oklab, var(--aov-danger) 60%, var(--border))",
  from: "var(--aov-line-strong)",
} as const

/** The day a match is played on in the plan's zone: its start, else the day it was given before its hour. */
const dayOf = (match: PlannedMatch, timezone: string) =>
  match.scheduledAt ? dayKeyInZone(match.scheduledAt, timezone) : (match.day ?? "")

function Group({
  ws,
  sheet,
  round,
  group,
  selected,
  onSelect,
}: {
  ws: Workspace
  sheet: SwissSheet
  round: number
  group: SheetGroup
  selected: string | null
  onSelect: (key: string) => void
}) {
  const timezone = ws.plan.timezone
  const filled = group.matches.filter(({ a, b }) => a && b).length
  // The matches by day, the day named once over its matches when the group plays on more than one.
  const ordered = [...group.matches].sort(
    (x, y) =>
      dayOf(x.match, timezone).localeCompare(dayOf(y.match, timezone)) ||
      (x.match.scheduledAt ?? "").localeCompare(y.match.scheduledAt ?? ""),
  )
  const days = new Set(ordered.map(({ match }) => dayOf(match, timezone)))
  const open = group.matches.flatMap(({ match, a, b }) =>
    [...(a ? [] : (["a"] as const)), ...(b ? [] : (["b"] as const))].map((side) => ({ key: match.key, side })),
  )
  // A team still waiting goes into the group's first open side in one click.
  const place = (team: string) => {
    const first = open[0]
    if (first) ws.change("matches", withSideTeam(ws.plan.matches, first.key, first.side, team))
  }
  const lean = group.won > group.lost ? "up" : group.won < group.lost ? "down" : "even"
  return (
    <section
      className="admin-panel min-w-0 overflow-hidden"
      data-record={recordKey(group.won, group.lost)}
      aria-label={`Nhóm ${group.won}–${group.lost}, lượt ${round}`}
    >
      <header className="flex h-9 items-center justify-between gap-2 border-b px-3">
        <span className="type-label flex items-baseline gap-1.5">
          <span className="text-muted-foreground">Nhóm</span>
          <span
            className={cn(
              "tabular-nums",
              lean === "up" && "text-(--aov-success)",
              lean === "down" && "text-(--aov-danger)",
            )}
          >
            {group.won}–{group.lost}
          </span>
        </span>
        <span
          className={cn(
            "type-meta tabular-nums",
            filled === group.capacity ? "text-(--aov-success)" : "text-muted-foreground",
          )}
          title={`${filled} trên ${group.capacity} trận đã đủ hai đội`}
        >
          {filled}/{group.capacity}
        </span>
      </header>
      {ordered.map((entry, index) => {
        const day = dayOf(entry.match, timezone)
        const first = index === 0 || dayOf(ordered[index - 1]!.match, timezone) !== day
        return (
          <div key={entry.match.key}>
            {first && (days.size > 1 || day) && (
              <p className="type-meta border-b bg-muted/40 px-3 py-1">{day ? boxDay(day) : "Chưa có ngày"}</p>
            )}
            <Line
              ws={ws}
              sheet={sheet}
              round={round}
              group={group}
              entry={entry}
              selected={entry.match.key === selected}
              onSelect={() => onSelect(entry.match.key)}
            />
          </div>
        )
      })}
      {group.waiting.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t bg-muted/30 px-3 py-2">
          <span className="type-meta mr-0.5">Chờ xếp</span>
          {group.waiting.map((id) => {
            const team = ws.team(id)
            const can = ws.canEdit && open.length > 0
            return (
              <button
                key={id}
                type="button"
                disabled={!can}
                onClick={() => place(id)}
                title={can ? `Xếp ${team.name} vào trận còn trống` : team.name}
                aria-label={can ? `Xếp ${team.name} vào trận còn trống` : team.name}
                className="rounded-md p-0.5 enabled:hover:bg-muted disabled:cursor-default"
              >
                <TeamLogo team={team} size={20} />
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}

/** A match of a group on one line: a side, its score, hour or day in the middle, the other side. */
function Line({
  ws,
  sheet,
  round,
  group,
  entry,
  selected,
  onSelect,
}: {
  ws: Workspace
  sheet: SwissSheet
  round: number
  group: SheetGroup
  entry: SheetMatch
  selected: boolean
  onSelect: () => void
}) {
  const { match, scoreA, scoreB, winner } = entry
  const scored = scoreA != null && scoreB != null
  const middle = scored ? (
    <>
      <span className={resultScore(sheetResult(winner, "a"))}>{scoreA}</span>–
      <span className={resultScore(sheetResult(winner, "b"))}>{scoreB}</span>
    </>
  ) : match.scheduledAt ? (
    formatInZone(match.scheduledAt, ws.plan.timezone, { hour: "2-digit", minute: "2-digit" })
  ) : (
    "vs"
  )
  const name = (side: SheetSide) => (entry[side] ? ws.team(entry[side]).name : "chờ xếp đội")
  return (
    <div
      className={cn(
        "grid min-h-10 grid-cols-[minmax(0,1fr)_3rem_minmax(0,1fr)] items-stretch border-b last:border-b-0",
        selected && "outline-2 -outline-offset-2 outline-primary",
      )}
    >
      <Side ws={ws} sheet={sheet} round={round} group={group} entry={entry} side="a" />
      <button
        type="button"
        onClick={onSelect}
        aria-current={selected || undefined}
        aria-label={`Mở trận ${name("a")} gặp ${name("b")}${scored ? `, ${scoreA} : ${scoreB}` : ""}`}
        title="Mở trận"
        className={cn(
          "type-meta flex items-center justify-center tabular-nums hover:bg-muted",
          scored && "font-semibold text-foreground",
        )}
      >
        {middle}
      </button>
      <Side ws={ws} sheet={sheet} round={round} group={group} entry={entry} side="b" />
    </div>
  )
}

/**
 * One side of a match line. A team shows its logo and short name, the winner's half tinted; a side still to be drawn is
 * a "+". Either opens the list of teams to put there while the plan can be edited.
 */
function Side({
  ws,
  sheet,
  round,
  group,
  entry,
  side,
}: {
  ws: Workspace
  sheet: SwissSheet
  round: number
  group: SheetGroup
  entry: SheetMatch
  side: SheetSide
}) {
  const id = entry[side]
  const team = id ? ws.team(id) : null
  const result = sheetResult(entry.winner, side)
  const face = team ? (
    <>
      <TeamLogo team={team} size={20} className={resultLogo(result)} />
      <span className={cn("type-body min-w-0 truncate", resultName(result))}>{team.shortName}</span>
    </>
  ) : (
    <span
      className={cn(
        "flex size-6 items-center justify-center rounded-md border border-dashed text-muted-foreground",
        ws.canEdit && "group-hover/side:border-primary group-hover/side:text-primary",
      )}
    >
      <Plus aria-hidden className="size-3.5" />
    </span>
  )
  const look = cn(
    "group/side flex min-w-0 items-center gap-1.5 px-2",
    side === "a" && "flex-row-reverse",
    resultHalf(result),
  )
  if (!ws.canEdit)
    return (
      <span className={look} title={team?.name}>
        {face}
      </span>
    )
  return (
    <TeamPicker ws={ws} sheet={sheet} round={round} group={group} entry={entry} side={side}>
      <button
        type="button"
        className={cn(look, "hover:bg-muted")}
        title={team ? `${team.name} · đổi đội` : "Chọn đội"}
        aria-label={team ? `Đổi đội ${team.name}` : `Chọn đội cho trận ${entry.match.key}`}
      >
        {face}
      </button>
    </TeamPicker>
  )
}

/**
 * The teams to put into a side, searchable: first those the group waits for, the teams holding its record that no
 * match of the round names yet, then every other team of the stage still free in the round, each with its record. A
 * team that already met the other side in an earlier round says so and comes last. A team set in the plan can be taken
 * out again.
 */
function TeamPicker({
  ws,
  sheet,
  round,
  group,
  entry,
  side,
  children,
}: {
  ws: Workspace
  sheet: SwissSheet
  round: number
  group: SheetGroup
  entry: SheetMatch
  side: SheetSide
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const current = entry[side]
  const other = entry[side === "a" ? "b" : "a"]
  const record = recordKey(group.won, group.lost)
  const { suggested, rest, met } = useMemo(() => {
    const taken = sheet.paired.get(round) ?? new Set<string>()
    const free = sheet.teams.filter((team) => !taken.has(team) && team !== current)
    const met = new Set<string>()
    if (other)
      for (const { match, a, b } of sheet.columns.flatMap((column) => column.groups.flatMap((g) => g.matches)))
        if (match.round < round && (a === other || b === other)) met.add(a === other ? (b ?? "") : (a ?? ""))
    const last = (list: string[]) => [...list.filter((team) => !met.has(team)), ...list.filter((team) => met.has(team))]
    const suggested = last(group.waiting.filter((team) => team !== current))
    const rest = last(free.filter((team) => !suggested.includes(team)))
    return { suggested, rest, met }
  }, [sheet, round, group, current, other])
  const pools = new Map(ws.plan.entrants.map((entrant) => [entrant.teamId, entrant.pool]))
  const recordOf = (team: string) => sheet.before.get(round)?.get(team) ?? null
  // A team whose match of the round before has no winner yet: its group is not known.
  const undecided = new Set(
    (sheet.columns[round - 2]?.groups ?? [])
      .flatMap((g) => g.matches)
      .filter(({ winner }) => !winner)
      .flatMap(({ a, b }) => [a, b])
      .filter((team) => team != null),
  )
  const detail = (team: string, inGroup: boolean) =>
    [
      met.has(team) && other ? `đã gặp ${ws.team(other).shortName}` : null,
      !inGroup && undecided.has(team) ? `chờ kết quả lượt ${round - 1}` : null,
      !inGroup && !undecided.has(team) && recordOf(team) ? `đang ${recordOf(team)!.replace("-", "–")}` : null,
      pools.get(team) ? `Pool ${pools.get(team)}` : null,
    ]
      .filter(Boolean)
      .join(", ")
  const pick = (team: string | null) => {
    ws.change("matches", withSideTeam(ws.plan.matches, entry.match.key, side, team))
    setOpen(false)
  }
  const planned = entry.match[side].type === "TEAM"
  const item = (team: string, inGroup: boolean) => {
    const view = ws.team(team)
    if (!matchesQuery(search, view.name, view.shortName)) return null
    const note = detail(team, inGroup)
    return (
      <CommandItem key={team} value={team} onSelect={() => pick(team)}>
        <TeamLogo team={view} size={20} />
        <span className="min-w-0 flex-1">
          <span className="type-body block truncate">{view.name}</span>
          {note && <span className={cn("type-meta block", met.has(team) && "text-(--aov-warning)")}>{note}</span>}
        </span>
      </CommandItem>
    )
  }
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setSearch("")
      }}
    >
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align={side === "a" ? "end" : "start"} className="w-72 max-w-[calc(100vw-2rem)] p-0">
        <Command shouldFilter={false} label="Chọn đội">
          <CommandInput placeholder="Tìm đội…" aria-label="Tìm đội" value={search} onValueChange={setSearch} />
          <CommandList className="max-h-72 overscroll-contain">
            <CommandEmpty>Không còn đội nào trống ở lượt này.</CommandEmpty>
            {suggested.length > 0 && (
              <CommandGroup heading={`Gợi ý: nhóm ${record.replace("-", "–")}`}>
                {suggested.map((team) => item(team, true))}
              </CommandGroup>
            )}
            {rest.length > 0 && (
              <CommandGroup heading={round === 1 ? "Đội đăng ký" : "Đội khác còn trống"}>
                {rest.map((team) => item(team, false))}
              </CommandGroup>
            )}
            {planned && (
              <CommandGroup>
                <CommandItem value="clear" onSelect={() => pick(null)} className="text-destructive">
                  <X aria-hidden className="size-4" />
                  Bỏ đội khỏi ô này
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

/** A record that ends a team's stage: its teams, and an empty place for each still to be decided. */
function Exit({ ws, exit }: { ws: Workspace; exit: SheetExit }) {
  const free = Math.max(0, exit.places - exit.teams.length)
  const on = exit.ends === "ON"
  return (
    <section
      className={cn(
        "min-w-0 overflow-hidden rounded-lg border",
        on ? "border-(--aov-success)/40 bg-(--aov-success-soft)" : "border-(--aov-danger)/40 bg-(--aov-danger-soft)",
      )}
      data-record={recordKey(exit.won, exit.lost)}
      data-ends={exit.ends}
    >
      <header className="flex h-8 items-center gap-2 px-3">
        <span className={cn("type-label tabular-nums", on ? "text-(--aov-success)" : "text-destructive")}>
          {exit.won}–{exit.lost}
        </span>
        <span className="type-meta">{on ? "Đi tiếp" : "Bị loại"}</span>
      </header>
      <div className="flex flex-wrap gap-1.5 px-3 pb-2">
        {exit.teams.map((id) => (
          <span key={id} title={ws.team(id).name}>
            <TeamLogo team={ws.team(id)} size={22} />
          </span>
        ))}
        {Array.from({ length: free }, (_, index) => (
          <span key={index} className="size-[22px] rounded-md border border-dashed" title="Chờ đội" />
        ))}
      </div>
    </section>
  )
}

/**
 * The draw of a round beside its name: a filled mark when its video is known, else a quiet one. It opens a small form
 * for the link, the moment of the video the draw starts at and the day it was held; saving writes the draft plan.
 */
function RoundDraw({ ws, stage, round }: { ws: Workspace; stage: CompetitionStage; round: number }) {
  const draws = ws.plan.draws ?? []
  const draw = drawOfRound(draws, stage.code, round)
  const [open, setOpen] = useState(false)
  const at = draw ? videoStart(draw.url) : null
  if (!draw && !ws.canEdit) return null
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "type-meta inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-2",
            draw
              ? "bg-(--aov-accent-soft) text-primary hover:bg-(--aov-accent-soft)/70"
              : "border border-dashed text-muted-foreground hover:border-primary hover:text-primary",
          )}
          aria-label={draw ? `Video bốc thăm lượt ${round}` : `Thêm video bốc thăm lượt ${round}`}
          title={draw ? `Video bốc thăm${at ? `, bắt đầu ở ${secondsClock(at)}` : ""}` : "Thêm video bốc thăm"}
        >
          <Clapperboard aria-hidden className="size-3.5" />
          {draw ? at ? secondsClock(at) : "Bốc thăm" : <Plus aria-hidden className="size-3" />}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)]">
        {open && (
          <DrawForm
            ws={ws}
            stage={stage}
            round={round}
            draw={draw}
            full={!draw && draws.length >= MAX_DRAWS}
            onDone={() => setOpen(false)}
          />
        )}
      </PopoverContent>
    </Popover>
  )
}

function DrawForm({
  ws,
  stage,
  round,
  draw,
  full,
  onDone,
}: {
  ws: Workspace
  stage: CompetitionStage
  round: number
  draw: CompetitionDraw | null
  full: boolean
  onDone: () => void
}) {
  const start = draw ? videoStart(draw.url) : null
  const [url, setUrl] = useState(draw ? withVideoStart(draw.url, null) : "")
  const [clock, setClock] = useState(start ? secondsClock(start) : "")
  const [heldOn, setHeldOn] = useState(draw?.heldOn ?? "")
  const link = url.trim()
  const linkOk = link.startsWith("https://")
  const seconds = clock.trim() ? clockSeconds(clock) : null
  const clockOk = !clock.trim() || seconds != null
  const ready = ws.canEdit && linkOk && clockOk && !full
  // A link pasted with its own start fills the moment, which then lives in its own field.
  const paste = (value: string) => {
    const found = videoStart(value.trim())
    if (found && !clock.trim()) setClock(secondsClock(found))
    setUrl(found ? withVideoStart(value.trim(), null) : value)
  }
  const draws = ws.plan.draws ?? []
  const save = () => {
    if (!ready) return
    const next: CompetitionDraw = {
      ...(draw ?? {}),
      url: withVideoStart(link, seconds),
      stageCode: stage.code,
      round,
      label: draw?.label?.trim() || `Lượt ${round}`,
      heldOn: heldOn || null,
    }
    ws.change("draws", draw ? draws.map((row) => (row === draw ? next : row)) : [...draws, next])
    onDone()
  }
  const remove = () => {
    ws.change(
      "draws",
      draws.filter((row) => row !== draw),
    )
    onDone()
  }
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
    >
      <p className="type-label">Video bốc thăm, lượt {round}</p>
      <label className="grid gap-1.5">
        <span className="type-meta">Link video</span>
        <Input
          type="url"
          inputMode="url"
          placeholder="https://www.youtube.com/watch?v=…"
          maxLength={2000}
          value={url}
          disabled={!ws.canEdit}
          onChange={(event) => paste(event.target.value)}
          aria-invalid={!!link && !linkOk}
        />
        {!!link && !linkOk && <span className="type-meta text-destructive">Link cần bắt đầu bằng https://</span>}
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="grid gap-1.5">
          <span className="type-meta">Bắt đầu tại</span>
          <Input
            placeholder="9:06:58"
            inputMode="numeric"
            value={clock}
            disabled={!ws.canEdit}
            onChange={(event) => setClock(event.target.value)}
            aria-invalid={!clockOk}
          />
        </label>
        <label className="grid gap-1.5">
          <span className="type-meta">Ngày bốc thăm</span>
          <Input
            type="date"
            value={heldOn}
            disabled={!ws.canEdit}
            onChange={(event) => setHeldOn(event.target.value)}
          />
        </label>
      </div>
      {!clockOk && <span className="type-meta text-destructive">Ghi giờ:phút:giây, như 9:06:58 hoặc 6:58.</span>}
      {full && (
        <span className="type-meta text-destructive">Giải đã có {MAX_DRAWS} lễ bốc thăm, bỏ bớt ở Tổng quan.</span>
      )}
      <div className="flex items-center gap-2">
        {draw && ws.canEdit && (
          <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={remove}>
            <Trash2 aria-hidden className="size-4" />
            Bỏ video
          </Button>
        )}
        {linkOk && clockOk && (
          <Button asChild variant="ghost" size="sm">
            <a href={withVideoStart(link, seconds)} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden className="size-4" />
              Xem thử
            </a>
          </Button>
        )}
        {ws.canEdit && (
          <Button type="submit" size="sm" className="ml-auto" disabled={!ready}>
            <Check aria-hidden className="size-4" />
            Lưu
          </Button>
        )}
      </div>
      <p className="type-meta">Ghi vào bản nháp; Stream hiện video sau khi cập nhật bản công bố.</p>
    </form>
  )
}
