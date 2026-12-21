import { Fragment, useMemo } from "react"
import { Link } from "react-router"
import { Check, ChevronRight, CirclePlay, Pencil, PencilLine, ShieldCheck, Upload } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { cn } from "@aov/ui/lib/utils"
import { TeamLogo } from "@/features/esports/components/primitives"
import { STATE_LABELS } from "@/features/esports/components/game/progress-badge"
import { RecordingGuideButton } from "@/features/esports/components/recording-guide"
import { roundName } from "@/features/esports/components/series/studio-head"
import { formatDay } from "@/features/esports/model/labels"
import {
  BOARD_PARTS,
  BOARD_PART_LABELS,
  boardFilterOf,
  boardPartWord,
  boardTotals,
  isBoardPart,
  lacksPart,
  narrowBoard,
  nextPlace,
  recordingBoard,
  type BoardCell,
  type BoardFilter,
  type BoardGame,
  type BoardMatch,
  type BoardPart,
  type BoardPlace,
  type BoardTotals,
} from "@/features/esports/model/recording-board"
import { recordingYear } from "@/features/esports/model/recording-eras"
import type { RecordingState } from "@/features/esports/model/recording-progress"
import { recordingPath } from "@/features/esports/pages/esports-shell"
import { FilterChips, TeamFilter } from "../schedule/schedule-toolbar"
import { Notice, type Workspace } from "./parts"
import "./record-board.css"

const FILTER_LABELS: Record<Exclude<BoardFilter, BoardPart>, string> = {
  ALL: "Tất cả ván",
  MISSING: "Còn thiếu",
  READY: "Chờ xuất bản",
  CHANGED: "Đã sửa sau khi xuất bản",
}

const STATES: Record<RecordingState, { label: string; icon: typeof Check }> = {
  recording: { label: "Đang ghi", icon: Pencil },
  ready: { label: "Chờ xuất bản", icon: Upload },
  confirmed: { label: "Đã xuất bản", icon: ShieldCheck },
  changed: { label: "Đã sửa", icon: PencilLine },
}

/** The steps of a game, so the desk opens on what was pressed; its way back returns to the board as it was. */
type OpenGame = (match: BoardMatch, game: BoardGame | null, step?: string | null) => { to: string; state: object }

/**
 * Every game of the tournament against every part of its record: what is there, what is begun and what lacks. A part at
 * the head of its column narrows the board to the games that lack it, a cell opens its game on the tool that records
 * it, and one button goes on with the next game that needs something.
 */
export function RecordStep({ ws }: { ws: Workspace }) {
  const { games, series, loaded, focus, plan } = ws
  const compact = usePageLayout() === "compact"
  const year = recordingYear(ws.entry.content.tournament)
  const videosLost = !!ws.entry.content.tournament.videosLost
  const board = useMemo(
    () => (games && loaded ? recordingBoard({ series, games, year, now: Date.now(), videosLost }) : null),
    [games, loaded, series, year, videosLost],
  )
  const teamId = focus.team ?? ""
  const filter = boardFilterOf(focus.show)
  const own = useMemo(() => narrowBoard(board ?? [], "ALL", teamId), [board, teamId])
  const shown = useMemo(() => narrowBoard(own, filter), [own, filter])
  const totals = useMemo(() => boardTotals(own), [own])
  const { rows, loader } = useRevealedRows(shown, `${filter}-${teamId}`, 40)

  if (!board) return <p className="type-meta">Đang đọc các ván đã ghi…</p>
  if (!board.length)
    return (
      <Notice>
        Chưa có ván nào để ghi. Một trận hiện ở đây khi tới giờ đấu hoặc có tỷ số.{" "}
        <button type="button" className="underline" onClick={() => ws.go("schedule")}>
          Mở lịch đấu
        </button>
      </Notice>
    )

  const part = isBoardPart(filter) ? filter : null
  const write = ws.access.canWrite
  const open: OpenGame = (match, game, step) => ({
    to: recordingPath(ws.entry.id, match.record.id, { game: game?.id, step, edit: write }),
    state: { fromSchedule: true, part },
  })
  const setFilter = (next: BoardFilter) => ws.keep({ show: next === "ALL" || next === filter ? undefined : next })
  const parts = BOARD_PARTS.filter((id) => totals.parts[id].total > 0)
  const next = write ? nextPlace(shown, part) : null
  const teamIds = plan.entrants.filter((entry) => entry.status !== "WITHDRAWN").map((entry) => entry.teamId)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {compact && next && <GoOn ws={ws} place={next} part={part} open={open} board={own} />}
        <div className="flex w-full items-center gap-1 md:w-48">
          <div className="min-w-0 flex-1">
            <TeamFilter ws={ws} teamIds={teamIds} teamId={teamId} onTeam={(id) => ws.keep({ team: id || undefined })} />
          </div>
          {compact && <RecordingGuideButton year={year} />}
        </div>
        <FilterChips
          label="Lọc ván"
          scroll={compact}
          value={filter}
          options={filterOptions(totals, filter, compact ? parts : [])}
          onPick={setFilter}
        />
        {!compact && next && (
          <div className="ml-auto">
            <GoOn ws={ws} place={next} part={part} open={open} board={own} />
          </div>
        )}
      </div>
      {filter === "READY" && shown.length > 0 && (
        <ToPublish ws={ws}>Các ván này đã đủ mục cần ghi và chưa lên trang công khai.</ToPublish>
      )}
      {filter === "CHANGED" && shown.length > 0 && (
        <ToPublish ws={ws}>Trang công khai vẫn hiện bản cũ của các ván này cho tới khi xuất bản lại.</ToPublish>
      )}

      {!compact && shown.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <RecordingGuideButton year={year} />
          <Legend />
        </div>
      )}

      {!shown.length ? (
        <p className="type-body rounded-lg border border-dashed px-4 py-6 text-center text-muted-foreground">
          {part ? `Mọi ván đã có ${boardPartWord(part)}.` : "Không có ván nào ở nhóm này."}
        </p>
      ) : compact ? (
        <BoardList ws={ws} rows={rows} parts={parts} open={open} />
      ) : (
        <BoardTable
          ws={ws}
          rows={rows}
          parts={parts}
          totals={totals}
          filter={filter}
          onFilter={setFilter}
          open={open}
        />
      )}
      <InfiniteScroll query={loader} label="Đang tải thêm trận" />
    </div>
  )
}

function filterOptions(totals: BoardTotals, filter: BoardFilter, parts: readonly BoardPart[]) {
  const states = (["ALL", "MISSING", "READY", "CHANGED"] as const).map((value) => ({
    value: value as BoardFilter,
    label: FILTER_LABELS[value],
    count: value === "ALL" ? totals.games + totals.absent : totals.filters[value],
  }))
  const lacking = parts.map((part) => ({
    value: part as BoardFilter,
    label: `Thiếu ${boardPartWord(part)}`,
    count: totals.parts[part].total - totals.parts[part].done,
  }))
  return [...states, ...lacking].filter(({ value, count }) => value === "ALL" || value === filter || count > 0)
}

/** What the three looks of a cell say, and the number at the head of a column. */
function Legend() {
  return (
    <ul className="type-meta flex flex-wrap items-center gap-x-4 gap-y-1" aria-label="Chú thích bảng">
      {(
        [
          ["done", "Đã có"],
          ["partial", "Có một phần"],
          ["todo", "Chưa ghi"],
        ] as const
      ).map(([status, label]) => (
        <li key={status} className="flex items-center gap-1.5">
          <span className="rec-cell rec-cell-key" data-status={status} aria-hidden>
            {status === "done" && <Check size={12} />}
          </span>
          {label}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span className="rec-part-count" data-left aria-hidden>
          3
        </span>
        Số ván còn thiếu, bấm tên cột để lọc
      </li>
    </ul>
  )
}

function ToPublish({ ws, children }: { ws: Workspace; children: string }) {
  return (
    <Notice>
      {children}{" "}
      <button type="button" className="underline" onClick={() => ws.go("publish")}>
        Mở “Kiểm tra và xuất bản”
      </button>
    </Notice>
  )
}

/** Goes on with the next game that needs something, and says which one and what. */
function GoOn({
  ws,
  place,
  part,
  board,
  open,
}: {
  ws: Workspace
  place: BoardPlace
  part: BoardPart | null
  board: readonly BoardMatch[]
  open: OpenGame
}) {
  const match = board.find((row) => row.record.id === place.record.id)!
  const game = match.games.find((row) => row.id === place.gameId) ?? null
  const { teamAId, teamBId } = match.record.content
  const what = part ? boardPartWord(part) : (game?.need?.gap ?? game?.need?.label)?.toLocaleLowerCase("vi")
  return (
    <Button asChild className="h-auto min-h-11 justify-start gap-3 py-2 whitespace-normal max-md:w-full">
      <Link {...open(match, game, place.step)}>
        <CirclePlay className="size-5" aria-hidden />
        <span className="text-left">
          <span className="block">Ghi tiếp{what ? `: ${what}` : ""}</span>
          <span className="block text-xs font-normal">
            {ws.team(teamAId).shortName} – {ws.team(teamBId).shortName}, ván {place.number}
          </span>
        </span>
      </Link>
    </Button>
  )
}

/** Which match: its teams with the score, and when and where in the tournament it was played. */
function MatchName({ ws, match }: { ws: Workspace; match: BoardMatch }) {
  const { content } = match.record
  const score = content.result
  const side = (id: string, won: boolean) => (
    <span className={cn("flex min-w-0 items-center gap-1.5", won ? "font-semibold" : "text-muted-foreground")}>
      <TeamLogo team={ws.team(id)} size={20} />
      <span className="truncate">{ws.team(id).shortName}</span>
    </span>
  )
  return (
    <>
      <span className="flex min-w-0 items-center gap-2">
        {side(content.teamAId, !!score && score.scoreA > score.scoreB)}
        <span className="shrink-0 tabular-nums">
          {score ? `${score.scoreA} – ${score.scoreB}` : <span className="text-muted-foreground">gặp</span>}
        </span>
        {side(content.teamBId, !!score && score.scoreB > score.scoreA)}
      </span>
      <span className="type-meta flex gap-3">
        <span className="shrink-0">{formatDay(content.scheduledAt)}</span>
        <span className="truncate">{roundName(content)}</span>
      </span>
    </>
  )
}

function GameState({ game }: { game: BoardGame }) {
  const { label, icon: Icon } = STATES[game.state]
  const quiet = game.state === "confirmed"
  return (
    <span className="rec-state" data-state={game.state} title={STATE_LABELS[game.state]}>
      <Icon size={14} aria-hidden />
      <span className={quiet ? "sr-only" : undefined}>{label}</span>
    </span>
  )
}

function PartCell({ cell, link, words }: { cell: BoardCell; link: ReturnType<OpenGame>; words: string }) {
  return (
    <Link
      {...link}
      className="rec-cell"
      data-status={cell.status}
      title={words}
      aria-label={words}
      // The keyboard goes from gap to gap; what is recorded is reached through its game.
      tabIndex={cell.status === "done" ? -1 : undefined}
    >
      {cell.status === "done" ? <Check size={14} aria-hidden /> : cell.text}
    </Link>
  )
}

function BoardTable({
  ws,
  rows,
  parts,
  totals,
  filter,
  onFilter,
  open,
}: {
  ws: Workspace
  rows: readonly BoardMatch[]
  parts: readonly BoardPart[]
  totals: BoardTotals
  filter: BoardFilter
  onFilter: (filter: BoardFilter) => void
  open: OpenGame
}) {
  return (
    <table className="rec-board">
      <colgroup>
        <col className="rec-col-match" />
        <col className="rec-col-game" />
        {parts.map((part) => (
          <col key={part} />
        ))}
        <col className="rec-col-state" />
      </colgroup>
      <thead>
        <tr>
          <th scope="col">Trận</th>
          <th scope="col">Ván</th>
          {parts.map((part) => {
            const { done, total } = totals.parts[part]
            const left = total - done
            const name = BOARD_PART_LABELS[part]
            return (
              <th key={part} scope="col" className="rec-part">
                <button
                  type="button"
                  aria-pressed={filter === part}
                  data-full={!left || undefined}
                  aria-label={left ? `${name}: ${left}/${total} ván còn thiếu` : `${name}: mọi ván đã có`}
                  title={
                    left
                      ? `Chỉ xem ${left} ván còn thiếu ${boardPartWord(part)}`
                      : `Mọi ván đã có ${boardPartWord(part)}`
                  }
                  onClick={() => onFilter(part)}
                >
                  <span className="rec-part-name">{name}</span>
                  <span className="rec-part-count" data-left={left || undefined}>
                    {left ? left : <Check size={14} aria-hidden />}
                  </span>
                  <span className="rec-part-bar" aria-hidden>
                    <span style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
                  </span>
                </button>
              </th>
            )
          })}
          <th scope="col">Xuất bản</th>
        </tr>
      </thead>
      {rows.map((match) => (
        <tbody key={match.record.id}>
          {[
            ...match.games.map((game) => ({ number: game.number, game })),
            ...match.missing.map((number) => ({ number, game: null })),
          ]
            .sort((a, b) => a.number - b.number)
            .map(({ number, game }, index, all) => (
              <tr key={number}>
                {index === 0 && (
                  <th scope="rowgroup" rowSpan={all.length} className="rec-match">
                    <Link {...open(match, null)} className="rec-match-link">
                      <MatchName ws={ws} match={match} />
                    </Link>
                  </th>
                )}
                <td className="rec-game">
                  <Link {...open(match, game, game?.need?.id)} aria-label={`Mở ván ${number}`}>
                    {number}
                    {game?.winner && (
                      <TeamLogo
                        team={ws.team(
                          game.winner === "A" ? match.record.content.teamAId : match.record.content.teamBId,
                        )}
                        size={18}
                      />
                    )}
                  </Link>
                </td>
                {game ? (
                  <>
                    {parts.map((part) => {
                      const cell = game.cells[part]
                      const words = `Ván ${number}, ${boardPartWord(part)}: ${cell.detail}`
                      return (
                        <td key={part}>
                          {cell.status !== "skipped" && (
                            <PartCell cell={cell} words={words} link={open(match, game, cell.step)} />
                          )}
                        </td>
                      )
                    })}
                    <td className="rec-state-cell">
                      <GameState game={game} />
                    </td>
                  </>
                ) : (
                  <td colSpan={parts.length + 1}>
                    <Link {...open(match, null)} className="rec-absent">
                      Chưa ghi ván {number}
                    </Link>
                  </td>
                )}
              </tr>
            ))}
        </tbody>
      ))}
    </table>
  )
}

/** The board where there is no room for its columns: a match after the other, each game with what it lacks in words. */
function BoardList({
  ws,
  rows,
  parts,
  open,
}: {
  ws: Workspace
  rows: readonly BoardMatch[]
  parts: readonly BoardPart[]
  open: OpenGame
}) {
  return (
    <ul className="space-y-5">
      {rows.map((match) => (
        <li key={match.record.id}>
          <Link {...open(match, null)} className="type-body block pb-1.5">
            <MatchName ws={ws} match={match} />
          </Link>
          <ul className="border-t">
            {match.games.map((game) => {
              const lacking = parts.filter((part) => lacksPart(game, part))
              return (
                <li key={game.id} className="border-b">
                  <Link
                    {...open(match, game, game.need?.id ?? (lacking[0] && game.cells[lacking[0]].step))}
                    className="flex min-h-12 items-center gap-3 py-2"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="type-body flex items-center gap-3">
                        Ván {game.number}
                        <GameState game={game} />
                      </span>
                      <span className="type-meta block">
                        {lacking.length ? (
                          <>
                            Thiếu{" "}
                            {lacking.map((part, index) => (
                              <Fragment key={part}>
                                {index > 0 && ", "}
                                {boardPartWord(part)}
                                {game.cells[part].text && ` ${game.cells[part].text}`}
                              </Fragment>
                            ))}
                          </>
                        ) : (
                          "Đã ghi đủ mọi phần"
                        )}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              )
            })}
            {match.missing.map((number) => (
              <li key={`missing-${number}`} className="border-b">
                <Link {...open(match, null)} className="type-body flex min-h-12 items-center gap-3 py-2">
                  <span className="min-w-0 flex-1">Ván {number}: chưa ghi</span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}
