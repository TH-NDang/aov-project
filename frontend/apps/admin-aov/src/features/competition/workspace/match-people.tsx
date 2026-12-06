import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { CrewMember, DocumentView, SeriesContent } from "@aov/community-contracts"
import { matchResult } from "@aov/community-contracts/bracket-results"
import { finalMatchKey, honourWords, matchHonour, type MatchHonour } from "@aov/community-contracts/match-honours"
import { Pencil } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { localeText } from "@aov/ui/lib/locale-text"
import { playerName } from "@aov/ui/lib/player-name"
import { confirmAction } from "@/components/confirm-dialog"
import { tournamentApi, tournamentError, tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { CrewEditor, CrewList } from "@/features/tournaments/components/crew-people"
import { LinkedPlayer, MvpChooser, usePlayerName } from "@/features/tournaments/components/mvp-chooser"
import { MAX_SERIES_CREW } from "@/features/tournaments/model/crew-model"
import { candidateName, mvpGroups } from "@/features/tournaments/model/mvp-model"
import { PlayerName } from "../peek/competitor-peek"
import { rosterOrder } from "./model"
import type { Workspace } from "./parts"

/** Admin reads Vietnamese. */
const adminText = localeText("vi-VN")

/**
 * What the best player of the match a series records is called: Finals MVP in the competition's final, as the plan
 * stands now, else Player of the Match. A series the plan has no match for is never the final.
 */
function honourOf(ws: Workspace, seriesId: string): MatchHonour {
  const { plan, resolved } = ws
  const match = plan.matches.find((item) => (resolved.get(item.key)?.seriesId || item.seriesId) === seriesId)
  if (!match) return "POM"
  const finalKey = finalMatchKey(plan, (item) => matchResult(item, resolved.get(item.key)))
  return matchHonour(match.key, finalKey, ws.entry.content.tournament.competitionType)
}

/** The honour's name with its short form, as a field is labelled. */
const honourLabel = (honour: MatchHonour) => `${honourWords(honour, adminText).long} (${honour})`

/**
 * The match's best player, the Player of the Match or in the final the Finals MVP, and the people of its own broadcast,
 * besides the tournament's crew. Read-only until the edit button; replacing or removing a recorded player asks first,
 * with the old and the new name.
 */
export function MatchPeople({ ws, record }: { ws: Workspace; record: DocumentView<SeriesContent> }) {
  const [editing, setEditing] = useState(false)
  const { mvpPlayerId, broadcast } = record.content
  const people = ws.entry.content.people
  const honour = honourOf(ws, record.id)
  if (editing) return <MatchPeopleForm ws={ws} record={record} honour={honour} onDone={() => setEditing(false)} />
  return (
    <div className="flex items-start gap-3">
      <dl className="grid min-w-0 flex-1 gap-x-6 gap-y-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="min-w-0">
          <dt className="type-label text-muted-foreground" title={honourWords(honour, adminText).more}>
            {honourLabel(honour)}
          </dt>
          <dd className="mt-1">
            {mvpPlayerId ? (
              <LinkedPlayer
                id={mvpPlayerId}
                known={ws.entry.content.players[mvpPlayerId]}
                renderName={(name) => <PlayerName id={mvpPlayerId}>{name}</PlayerName>}
              />
            ) : (
              <span className="type-body">Chưa có</span>
            )}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="type-label text-muted-foreground">Phát sóng riêng trận</dt>
          <dd className="mt-1">
            <CrewList crew={broadcast} people={people} actorKey={ws.access.actorKey} empty="Chưa có" />
          </dd>
        </div>
      </dl>
      {ws.canEdit && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Sửa ${honour} và phát sóng của trận`}
          title={`Sửa ${honour} và phát sóng của trận`}
          onClick={() => setEditing(true)}
        >
          <Pencil aria-hidden />
        </Button>
      )}
    </div>
  )
}

function MatchPeopleForm({
  ws,
  record,
  honour,
  onDone,
}: {
  ws: Workspace
  record: DocumentView<SeriesContent>
  honour: MatchHonour
  onDone: () => void
}) {
  const client = useQueryClient()
  const known = ws.entry.content.players
  const current = record.content.mvpPlayerId ?? null
  // Both rosters, starters first; the search reaches anyone else.
  const groups = mvpGroups(
    [record.content.teamAId, record.content.teamBId].map((teamId) => ({
      key: teamId,
      title: ws.team(teamId).name,
      players: rosterOrder(ws.rosters.filter((row) => row.content.teamId === teamId).map((row) => row.content)).map(
        (row) => ({
          id: row.playerId,
          name: playerName(known[row.playerId]?.nickname) ?? "Tuyển thủ",
          photoUrl: known[row.playerId]?.photoUrl,
        }),
      ),
    })),
  )
  const currentName = usePlayerName(
    current,
    (current && playerName(known[current]?.nickname)) || candidateName(groups, current),
  )
  const [mvp, setMvp] = useState<{ id: string | null; name: string }>({ id: current, name: "" })
  const [crew, setCrew] = useState<CrewMember[]>(record.content.broadcast ?? [])
  const save = useMutation({
    mutationFn: () => tournamentApi.save("series", record, { ...record.content, mvpPlayerId: mvp.id, broadcast: crew }),
    meta: { silent: true, successMessage: `Đã lưu ${honour} và phát sóng của trận.` },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: tournamentKeys.all })
      onDone()
    },
  })
  const unchanged = mvp.id === current && JSON.stringify(crew) === JSON.stringify(record.content.broadcast ?? [])
  const submit = async () => {
    if (current && mvp.id !== current) {
      const confirmed = await confirmAction({
        title: mvp.id ? `Đổi ${honour} của trận?` : `Bỏ ${honour} của trận?`,
        description: `${currentName} → ${mvp.id ? mvp.name || "tuyển thủ đã chọn" : `không có ${honour}`}.`,
        confirmLabel: mvp.id ? `Đổi ${honour}` : `Bỏ ${honour}`,
      })
      if (!confirmed) return
    }
    save.mutate()
  }

  return (
    <div
      className="space-y-5 rounded-lg border bg-background p-4"
      aria-label={`${honour} và phát sóng của trận`}
      role="group"
    >
      <section className="space-y-2">
        <h3 className="type-section-title">{honourLabel(honour)}</h3>
        <p className="type-meta">{honourWords(honour, adminText).more}</p>
        <MvpChooser
          value={mvp.id}
          groups={groups}
          context={{ tournamentId: ws.entry.id, teamId: record.content.teamAId }}
          disabled={save.isPending}
          onChange={(id, name) => setMvp({ id, name })}
        />
      </section>
      <section className="space-y-2">
        <h3 className="type-section-title">Phát sóng riêng trận</h3>
        <CrewEditor
          value={crew}
          onChange={setCrew}
          people={ws.entry.content.people}
          actorKey={ws.access.actorKey}
          max={MAX_SERIES_CREW}
          disabled={save.isPending}
        />
      </section>
      {save.error && (
        <p className="type-body text-destructive" role="alert">
          {tournamentError(save.error)}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" disabled={save.isPending || unchanged} onClick={() => void submit()}>
          Lưu
        </Button>
        <Button type="button" variant="ghost" disabled={save.isPending} onClick={onDone}>
          Hủy
        </Button>
      </div>
    </div>
  )
}
