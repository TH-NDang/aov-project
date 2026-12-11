import { useState, type ReactNode } from "react"
import type { CompetitionEntrant, TeamContent } from "@aov/community-contracts"
import { ClipboardList, CopyPlus, Plus, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { NativeSelect } from "@/components/native-select"
import { CreateProfileSheet } from "@/features/community/components/create-profile-sheet"
import { TeamLogo } from "@/features/esports/components/primitives"
import { tournamentApi } from "@/features/tournaments/api/tournament-api"
import { PasteNamesDialog } from "@/features/tournaments/components/paste-names-dialog"
import { RecordPicker } from "@/features/tournaments/components/record-picker"
import { ENTRY_STATUS_LABELS } from "../peek/peek-model"
import { EntryDrawFields } from "./entry-draw-fields"
import { EntrySourceField } from "./entry-source-field"
import type { Workspace } from "./parts"
import { berthSources } from "./qualification-model"
import { DraftFooter, SideSheet } from "./side-sheet"

/** How one team entered: its status, the pot it was drawn from and the competition it came through. */
export function EntrantSheet({
  ws,
  entry,
  onClose,
}: {
  ws: Workspace
  entry: CompetitionEntrant
  onClose: () => void
}) {
  const { name } = ws.team(entry.teamId)
  const update = (patch: Partial<CompetitionEntrant>) =>
    ws.change(
      "entrants",
      ws.plan.entrants.map((row) => (row.teamId === entry.teamId ? { ...row, ...patch } : row)),
    )
  return (
    <SideSheet
      title={name}
      about="Trạng thái, suất và nhóm bốc thăm của đội ở giải này"
      onClose={onClose}
      footer={<DraftFooter ws={ws} onClose={onClose} />}
    >
      <div className="space-y-5 p-5">
        <Line label="Trạng thái">
          <NativeSelect
            aria-label={`Trạng thái ${name}`}
            className="w-full"
            value={entry.status || "REGISTERED"}
            onChange={(event) => update({ status: event.target.value })}
          >
            {Object.entries(ENTRY_STATUS_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </Line>
        <Line label="Khu vực và nhóm bốc thăm">
          <EntryDrawFields
            entry={entry}
            name={name}
            editing
            known={[...new Set(ws.plan.entrants.flatMap((row) => (row.via ? [row.via] : [])))]}
            onChange={update}
          />
        </Line>
        <EntrySourceField
          entry={entry}
          name={name}
          editing
          sources={berthSources(ws.plan.berths)}
          links={ws.entry.qualification}
          onChange={(source) => update({ source })}
        />
      </div>
    </SideSheet>
  )
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="type-label">{label}</p>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

/** The ways to add teams, and the teams added that are not saved yet. */
export function AddTeamsSheet({
  ws,
  onRemove,
  onClose,
}: {
  ws: Workspace
  onRemove: (teamId: string) => void
  onClose: () => void
}) {
  const [adding, setAdding] = useState<"paste" | "create" | null>(null)
  const taken = ws.plan.entrants.map((row) => row.teamId)
  const saved = new Set(ws.baseline.entrants.map((row) => row.teamId))
  const fresh = taken.filter((id) => !saved.has(id))
  const add = (teams: { id: string; name: string; content?: TeamContent }[]) => {
    const added = teams.filter((team) => !taken.includes(team.id))
    for (const team of added) ws.rememberTeam(team.id, team.name, team.content)
    ws.change("entrants", [
      ...ws.plan.entrants,
      ...added.map((team) => ({ teamId: team.id, status: "REGISTERED", note: "" })),
    ])
  }
  return (
    <SideSheet
      title="Thêm đội"
      about="Chọn đội đã có, dán danh sách, tạo đội mới hoặc chép từ giải khác"
      onClose={onClose}
      footer={<DraftFooter ws={ws} onClose={onClose} />}
    >
      <div className="space-y-4 p-5">
        <RecordPicker
          kind="teams"
          value=""
          label="Chọn đội đã có"
          context={{ tournamentId: ws.entry.id }}
          exclude={taken}
          onChange={(teamId, name) => {
            if (!teamId) return
            add([{ id: teamId, name }])
            void tournamentApi
              .read("teams", teamId)
              .then((team) => ws.rememberTeam(teamId, team.content.name, team.content))
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => setAdding("paste")}>
            <ClipboardList aria-hidden /> Dán danh sách
          </Button>
          <Button type="button" variant="outline" onClick={() => setAdding("create")}>
            <Plus aria-hidden /> Tạo đội mới
          </Button>
          <Button type="button" variant="outline" onClick={() => ws.openCopy(["entrants", "rosters", "staff"])}>
            <CopyPlus aria-hidden /> Chép từ giải khác
          </Button>
        </div>
        {fresh.length > 0 && (
          <section className="space-y-1">
            <h3 className="type-label text-muted-foreground">Vừa thêm, chưa lưu</h3>
            <ul className="divide-y">
              {fresh.map((id) => (
                <li key={id} className="flex items-center gap-3 py-2">
                  <TeamLogo team={ws.team(id)} size={28} />
                  <span className="type-body min-w-0 flex-1 truncate">{ws.team(id).name}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Bỏ ${ws.team(id).name}`}
                    title="Bỏ"
                    onClick={() => onRemove(id)}
                  >
                    <X aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {adding === "paste" && (
        <PasteNamesDialog
          kind="teams"
          context={{ tournamentId: ws.entry.id }}
          exclude={taken}
          onAdd={add}
          onClose={() => setAdding(null)}
        />
      )}
      {adding === "create" && (
        <CreateProfileSheet
          kind="TEAM"
          submitLabel="Tạo và thêm vào giải"
          onClose={() => setAdding(null)}
          onCreated={(profile) => {
            setAdding(null)
            if (profile.entityId) add([{ id: profile.entityId, name: profile.content?.name ?? profile.code }])
          }}
        />
      )}
    </SideSheet>
  )
}
