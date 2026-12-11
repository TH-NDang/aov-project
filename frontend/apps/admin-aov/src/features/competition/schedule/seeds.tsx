import type { PlannedMatch } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { confirmAction } from "@/components/confirm-dialog"
import { NativeSelect } from "@/components/native-select"
import { TeamLogo } from "@/features/esports/components/primitives"
import { seedsFromTables } from "../model/schedule-model"
import type { Workspace } from "../workspace/parts"
import { DraftFooter, SideSheet } from "../workspace/side-sheet"

/** The seeds a stage's matches start from, in order; empty where it starts from none. */
export function stageSeeds(matches: readonly PlannedMatch[]) {
  const count = Math.max(
    0,
    ...matches.flatMap((match) => [match.a, match.b].map((slot) => (slot.type === "SEED" ? (slot.seed ?? 0) : 0))),
  )
  return Array.from({ length: count }, (_, index) => index + 1)
}

/** Which team holds each seed of a bracket: taken from the tables of the stages before it, or chosen one by one. */
export function SeedsSheet({ ws, matches, onClose }: { ws: Workspace; matches: PlannedMatch[]; onClose: () => void }) {
  const seeds = stageSeeds(matches)
  const { playoffSeeds } = ws.plan
  const source = seedsFromTables(ws.plan.stages, ws.entry.content.standings, matches[0]?.stageCode ?? "", seeds.length)
  const fill = async () => {
    if (!source) return
    const describe = (values: Record<number, string>) =>
      seeds.map((seed) => (values[seed] ? ws.team(values[seed]).shortName : "–")).join(", ")
    if (Object.keys(playoffSeeds).length && describe(playoffSeeds) !== describe(source)) {
      const confirmed = await confirmAction({
        title: "Thay hạt giống hiện tại?",
        description: `${describe(playoffSeeds)} → ${describe(source)}. Nhánh đấu trong bản nháp đổi theo khi bạn lưu.`,
        confirmLabel: "Thay hạt giống",
      })
      if (!confirmed) return
    }
    ws.change("playoffSeeds", source)
  }
  const pick = (seed: number, teamId: string) => {
    const values = { ...playoffSeeds }
    if (teamId) values[seed] = teamId
    else delete values[seed]
    ws.change("playoffSeeds", values)
  }
  return (
    <SideSheet
      title="Hạt giống"
      about="Đội giữ từng hạt giống của nhánh đấu"
      onClose={onClose}
      footer={<DraftFooter ws={ws} onClose={onClose} />}
    >
      <div className="space-y-4 p-5">
        {source && ws.canEdit && (
          <Button type="button" variant="outline" onClick={() => void fill()}>
            Lấy từ bảng xếp hạng
          </Button>
        )}
        <div className="space-y-3">
          {seeds.map((seed) => {
            const id = playoffSeeds[seed]
            return (
              <label key={seed} className="flex items-center gap-3">
                <span className="type-label w-5 text-right tabular-nums">{seed}</span>
                {id ? (
                  <TeamLogo team={ws.team(id)} size={28} />
                ) : (
                  <span className="size-7 shrink-0 rounded-md border border-dashed" />
                )}
                <NativeSelect
                  aria-label={`Hạt giống ${seed}`}
                  className="min-w-0 flex-1"
                  disabled={!ws.canEdit}
                  value={id || ""}
                  onChange={(event) => pick(seed, event.target.value)}
                >
                  <option value="">Chưa xác định</option>
                  {ws.plan.entrants
                    .filter((entry) => entry.status !== "WITHDRAWN")
                    .map((entry) => (
                      <option key={entry.teamId} value={entry.teamId}>
                        {ws.team(entry.teamId).name}
                      </option>
                    ))}
                </NativeSelect>
              </label>
            )
          })}
        </div>
      </div>
    </SideSheet>
  )
}
