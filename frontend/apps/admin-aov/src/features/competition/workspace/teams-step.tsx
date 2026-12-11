import { useEffect, useState } from "react"
import {
  personRoleLabels,
  type DocumentView,
  type Lane,
  type PlayerContent,
  type RosterMembershipContent,
  type StaffMember,
  type TournamentContent,
} from "@aov/community-contracts"
import { ArrowDown, ArrowUp, Crown, Ellipsis, Pencil, Plus, Ticket, Trash2, UserRoundPlus, Users } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/dropdown-menu"
import { playerName } from "@aov/ui/lib/player-name"
import { cn } from "@aov/ui/lib/utils"
import { confirmAction } from "@/components/confirm-dialog"
import { LaneIcon, PlayerPhoto, TeamLogo } from "@/features/esports/components/primitives"
import { RosterBoardSheet } from "@/features/tournaments/components/roster-board-sheet"
import { TeamRecordSheet } from "@/features/tournaments/components/team-record-sheet"
import { PersonChip, type KnownPeople } from "@/features/tournaments/components/crew-people"
import { staffOfTeam } from "@/features/tournaments/model/crew-model"
import { FillMissingRosters } from "./missing-rosters"
import { PlayerName, TeamName } from "../peek/competitor-peek"
import { ENTRY_STATUS_LABELS } from "../peek/peek-model"
import { rosterBoard, rosterOrder } from "./model"
import { CheckMark } from "./content-check"
import { AddTeamsSheet, EntrantSheet } from "./entrant-sheet"
import { EntryDrawFields } from "./entry-draw-fields"
import { EntrySourceField } from "./entry-source-field"
import { berthSources } from "./qualification-model"
import { Chip, Panel, type Workspace } from "./parts"
import { useRosterPlayers } from "./use-roster-players"
import { LANE_LABELS } from "@/lib/lanes"

type Names = { players?: Map<string, PlayerContent>; loading: boolean }

const nicknameOf = (names: Names, playerId: string) =>
  playerName(names.players?.get(playerId)?.nickname) ?? (names.loading ? "…" : "Chưa rõ tên")

/** The crown after a captain's name. */
const CaptainMark = ({ row }: { row: RosterMembershipContent }) =>
  row.captain ? (
    <span role="img" aria-label="Đội trưởng" title="Đội trưởng" className="shrink-0 text-(--aov-warning)">
      <Crown aria-hidden className="size-3.5 fill-current" />
    </span>
  ) : null

/** A starter in the position they play: the largest thing in a roster, since it is what a reader looks for. */
function Starter({ lane, rows, names }: { lane: Lane; rows: RosterMembershipContent[]; names: Names }) {
  if (!rows.length)
    return (
      <div className="flex min-h-12 items-center gap-2 rounded-md border border-dashed px-2.5 py-1.5">
        <LaneIcon lane={lane} size={16} className="shrink-0 opacity-50" />
        <span className="type-meta">Chưa có {LANE_LABELS[lane].short.toLowerCase()}</span>
      </div>
    )
  return (
    <div className="flex min-h-12 min-w-0 flex-col justify-center gap-1.5 rounded-md border bg-background px-2.5 py-1.5">
      {rows.map((row) => {
        const nickname = nicknameOf(names, row.playerId)
        return (
          <div key={row.playerId} className="flex min-w-0 items-center gap-2" title={row.note ?? undefined}>
            <PlayerPhoto name={nickname} url={names.players?.get(row.playerId)?.photoUrl} size={32} />
            <span className="min-w-0">
              <span className="type-body flex min-w-0 items-center gap-1">
                <PlayerName id={row.playerId}>{nickname}</PlayerName>
                <CaptainMark row={row} />
              </span>
              <span className="type-meta flex items-center gap-1">
                <LaneIcon lane={lane} size={14} className="shrink-0" />
                <span className="truncate">{LANE_LABELS[lane].short}</span>
              </span>
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** Everyone who is not a starter, small and on one line; `faded` marks those who no longer play for the team. */
function Others({
  label,
  rows,
  names,
  faded,
}: {
  label: string
  rows: RosterMembershipContent[]
  names: Names
  faded?: boolean
}) {
  if (!rows.length) return null
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span className="type-label text-muted-foreground">{label}</span>
      {rows.map((row) => {
        const nickname = nicknameOf(names, row.playerId)
        return (
          <span
            key={row.playerId}
            title={row.note ?? undefined}
            className={cn(
              "type-body inline-flex items-center gap-1.5 rounded-full border py-0.5 pr-2.5 pl-0.5",
              faded && "text-muted-foreground opacity-70",
            )}
          >
            <PlayerPhoto name={nickname} url={names.players?.get(row.playerId)?.photoUrl} size={20} />
            <PlayerName id={row.playerId}>{nickname}</PlayerName>
            <CaptainMark row={row} />
            {row.lane && <LaneIcon lane={row.lane} size={14} className="shrink-0" />}
          </span>
        )
      })}
    </span>
  )
}

/** A team's coaches and analysts at this tournament, on one line under its roster; edited in the roster sheet. */
function Staff({ lines, people, actorKey }: { lines: StaffMember[]; people: KnownPeople; actorKey: string }) {
  if (!lines.length) return null
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <span className="type-label text-muted-foreground">Ban huấn luyện</span>
      {lines.map((line) => (
        <PersonChip
          key={`${line.pageId}-${line.role}`}
          pageId={line.pageId}
          known={people?.[line.pageId]}
          actorKey={actorKey}
          meta={line.title || personRoleLabels[line.role]}
        />
      ))}
    </div>
  )
}

/**
 * Entrants with their tournament rosters drawn out: who plays where, who waits on the bench and who left, and the
 * team's staff. `tournament` is the record that holds the staff; absent while it loads.
 */
export function TeamsStep({ ws, tournament }: { ws: Workspace; tournament?: DocumentView<TournamentContent> }) {
  const [missingOnly, setMissingOnly] = useState(ws.focus.show === "NO_ROSTER")
  const { team: focusTeam, open: focusOpen } = ws.focus
  const [rosterTeam, setRosterTeam] = useState<string | null>(focusTeam && focusOpen === "roster" ? focusTeam : null)
  const [recordTeam, setRecordTeam] = useState<string | null>(focusTeam && focusOpen === "record" ? focusTeam : null)
  const [entrantTeam, setEntrantTeam] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  // A link to one team, from its profile or a card, lands on that team.
  const landing = focusTeam && !focusOpen ? focusTeam : null
  useEffect(() => {
    if (landing) document.getElementById(`entrant-${landing}`)?.scrollIntoView({ block: "center" })
  }, [landing])
  const rosterPlayers = useRosterPlayers(ws.entry.id, ws.access.actorKey, ws.rosters.length > 0)
  const names: Names = { players: rosterPlayers.data, loading: rosterPlayers.isPending }
  const rostersOf = (teamId: string) =>
    ws.rosters.filter((row) => row.content.teamId === teamId).map((row) => row.content)
  const missing = ws.plan.entrants.filter((entry) => !rostersOf(entry.teamId).length).length
  const shown = ws.plan.entrants.filter((entry) => !missingOnly || !rostersOf(entry.teamId).length)
  const setEntrants = (value: typeof ws.plan.entrants) => ws.change("entrants", value)
  const sources = berthSources(ws.plan.berths)
  const missingIds = ws.plan.entrants
    .filter((entry) => entry.status !== "WITHDRAWN" && !rostersOf(entry.teamId).length)
    .map((entry) => entry.teamId)
  const move = (teamId: string, offset: -1 | 1) => {
    const next = [...ws.plan.entrants]
    const at = next.findIndex((entry) => entry.teamId === teamId)
    const other = next[at + offset]
    if (!other) return
    next[at + offset] = next[at]!
    next[at] = other
    setEntrants(next)
  }
  // A stage or a seeding may only name entrants, so the team leaves them in the same step.
  const withdraw = (teamId: string) =>
    ws.changeAll({
      entrants: ws.plan.entrants.filter((row) => row.teamId !== teamId),
      stages: ws.plan.stages.map((stage) =>
        stage.teamIds?.includes(teamId) ? { ...stage, teamIds: stage.teamIds.filter((id) => id !== teamId) } : stage,
      ),
      playoffSeeds: Object.fromEntries(Object.entries(ws.plan.playoffSeeds).filter(([, id]) => id !== teamId)),
    })
  const remove = async (teamId: string) => {
    const confirmed = await confirmAction({
      title: `Gỡ ${ws.team(teamId).name} khỏi giải?`,
      description: "Đội sẽ rời danh sách tham dự khi bạn lưu bản nháp. Hồ sơ đội và đội hình đã nhập không bị xóa.",
      confirmLabel: "Gỡ đội",
    })
    if (confirmed) withdraw(teamId)
  }
  const entrant = ws.plan.entrants.find((entry) => entry.teamId === entrantTeam)

  return (
    <div className="space-y-4">
      {ws.loaded && missing > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-(--aov-warning-soft) px-3.5 py-2">
          <span className="type-body">{missing} đội chưa có đội hình</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={missingOnly}
            onClick={() => setMissingOnly(!missingOnly)}
          >
            {missingOnly ? "Xem tất cả đội" : "Chỉ xem các đội này"}
          </Button>
          {ws.canEdit && missingIds.length > 0 && <FillMissingRosters ws={ws} teamIds={missingIds} />}
        </div>
      )}
      <Panel
        title="Đội tham dự"
        icon={Users}
        action={
          ws.canEdit && (
            <Button type="button" variant="outline" size="sm" onClick={() => setAdding(true)}>
              <Plus aria-hidden /> Thêm đội
            </Button>
          )
        }
      >
        {shown.map((entry) => {
          const view = ws.team(entry.teamId)
          const rows = rostersOf(entry.teamId)
          const board = rosterBoard(rows)
          const used = ws.plan.matches.some(
            (match) => match.a.teamId === entry.teamId || match.b.teamId === entry.teamId,
          )
          return (
            <section
              key={entry.teamId}
              id={`entrant-${entry.teamId}`}
              aria-label={view.name}
              className={cn(
                "scroll-mt-24 border-b px-4 py-3 last:border-b-0",
                landing === entry.teamId && "bg-(--aov-accent-soft)",
              )}
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="type-meta w-4 text-right">{ws.plan.entrants.indexOf(entry) + 1}</span>
                <TeamLogo team={view} size={32} />
                <TeamName id={entry.teamId} className="type-section-title min-w-0" />
                {entry.status === "WITHDRAWN" && <Chip tone="danger">{ENTRY_STATUS_LABELS.WITHDRAWN}</Chip>}
                <EntryDrawFields entry={entry} name={view.name} editing={false} known={[]} onChange={() => {}} />
                <EntrySourceField
                  entry={entry}
                  name={view.name}
                  editing={false}
                  sources={sources}
                  links={ws.entry.qualification}
                  onChange={() => {}}
                />
                {!rows.length && ws.loaded && <Chip tone="warn">Chưa có đội hình</Chip>}
                <span className="ml-auto flex items-center gap-1">
                  <CheckMark ws={ws} part={`TEAM:${entry.teamId}`} compact />
                  <Button type="button" variant="outline" size="sm" onClick={() => setRosterTeam(entry.teamId)}>
                    <UserRoundPlus aria-hidden /> {rows.length ? "Sửa đội hình" : "Thêm đội hình"}
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Thao tác khác của ${view.name}`}
                        title="Thao tác khác"
                      >
                        <Ellipsis aria-hidden />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setRecordTeam(entry.teamId)}>
                        <Pencil aria-hidden /> Hồ sơ đội và tuyển thủ
                      </DropdownMenuItem>
                      {ws.canEdit && (
                        <>
                          <DropdownMenuItem onSelect={() => setEntrantTeam(entry.teamId)}>
                            <Ticket aria-hidden /> Suất, nhóm và trạng thái
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={ws.plan.entrants[0] === entry}
                            onSelect={() => move(entry.teamId, -1)}
                          >
                            <ArrowUp aria-hidden /> Đưa lên trên
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={ws.plan.entrants.at(-1) === entry}
                            onSelect={() => move(entry.teamId, 1)}
                          >
                            <ArrowDown aria-hidden /> Đưa xuống dưới
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            disabled={used}
                            onSelect={() => void remove(entry.teamId)}
                          >
                            <Trash2 aria-hidden /> {used ? "Đã có trong lịch, chưa gỡ được" : "Gỡ khỏi giải"}
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </span>
              </div>
              {rows.length > 0 && (
                <>
                  <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                    {board.lanes.map((cell) => (
                      <Starter key={cell.lane} lane={cell.lane} rows={cell.players} names={names} />
                    ))}
                  </div>
                  {rows.length > board.lanes.reduce((sum, cell) => sum + cell.players.length, 0) && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5">
                      <Others label="Chính thức, chưa rõ vị trí" rows={board.unplaced} names={names} />
                      <Others label="Dự bị" rows={board.bench} names={names} />
                      <Others label="Đã rời" rows={board.left} names={names} faded />
                      <Others label="Chưa rõ vai trò" rows={board.unknown} names={names} />
                    </div>
                  )}
                </>
              )}
              {tournament && (
                <Staff
                  lines={staffOfTeam(tournament.content.staff, entry.teamId)}
                  people={ws.entry.content.people}
                  actorKey={ws.access.actorKey}
                />
              )}
            </section>
          )
        })}
        {!ws.plan.entrants.length && <p className="type-body px-4 py-6 text-muted-foreground">Chưa có đội tham dự.</p>}
        {rosterPlayers.isError && (
          <p className="type-meta border-t px-4 py-2">
            Chưa tải được tên tuyển thủ. Mở "Sửa đội hình" để xem chi tiết.
          </p>
        )}
      </Panel>
      {recordTeam && (
        <TeamRecordSheet
          teamId={recordTeam}
          playerIds={rosterOrder(rostersOf(recordTeam)).map((row) => row.playerId)}
          actorKey={ws.access.actorKey}
          canWrite={ws.access.canWrite}
          onClose={() => setRecordTeam(null)}
        />
      )}
      {rosterTeam && ws.loaded && (
        <RosterBoardSheet
          key={rosterTeam}
          teamId={rosterTeam}
          team={ws.teams[rosterTeam]}
          tournamentId={ws.entry.id}
          rows={ws.rosters.filter((row) => row.content.teamId === rosterTeam)}
          players={rosterPlayers.data}
          actorKey={ws.access.actorKey}
          canWrite={ws.access.canWrite}
          onClose={() => setRosterTeam(null)}
        />
      )}
      {entrant && <EntrantSheet ws={ws} entry={entrant} onClose={() => setEntrantTeam(null)} />}
      {adding && <AddTeamsSheet ws={ws} onRemove={withdraw} onClose={() => setAdding(false)} />}
    </div>
  )
}
