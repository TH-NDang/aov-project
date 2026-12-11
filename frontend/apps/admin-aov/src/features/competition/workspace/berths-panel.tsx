import { useState, type ReactNode } from "react"
import type { CompetitionBerth, QualificationLinks, QualificationOnward } from "@aov/community-contracts"
import { placeOrdinals } from "@aov/community-contracts"
import { useQueries } from "@tanstack/react-query"
import { ArrowRight, ListPlus, Plus, Trash2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { NativeSelect } from "@/components/native-select"
import { tournamentApi, tournamentError, tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { RecordPicker } from "@/features/tournaments/components/record-picker"
import { Chip, type Workspace } from "./parts"
import { berthSources, berthsIssue, fillBerth, placeWords } from "./qualification-model"
import { SheetSection } from "./side-sheet"

/** The names of the competitions berths and entrants name: what the last read found, else each record itself. */
export function useSourceNames(ids: readonly string[], links?: QualificationLinks | null): Record<string, string> {
  const unknown = ids.filter((id) => id && !links?.sources[id])
  const records = useQueries({
    queries: unknown.map((id) => ({
      queryKey: tournamentKeys.pickerSelected("tournaments", id),
      queryFn: ({ signal }: { signal: AbortSignal }) => tournamentApi.read("tournaments", id, signal),
    })),
  })
  const names: Record<string, string> = {}
  for (const id of ids) names[id] = links?.sources[id]?.name ?? "Giải đang tải…"
  unknown.forEach((id, index) => {
    const name = records[index]?.data?.content.name
    if (name) names[id] = name
  })
  return names
}

/**
 * The places of other competitions that send teams here (ADR-051), such as places 1 to 4 of a domestic league going to
 * the Swiss stage. Each berth can fill the competition with the teams its source's final table places in its range.
 */
export function BerthsPanel({ ws }: { ws: Workspace }) {
  const berths = ws.plan.berths ?? []
  const [note, setNote] = useState("")
  const [filling, setFilling] = useState<number | null>(null)
  const links = ws.entry.qualification
  const issue = berthsIssue(berths)
  const names = useSourceNames(berthSources(berths), links)
  const stageName = (code?: string | null) => ws.plan.stages.find((stage) => stage.code === code)?.name
  const setBerths = (value: CompetitionBerth[]) => ws.change("berths", value)
  const patch = (index: number, value: Partial<CompetitionBerth>) =>
    setBerths(berths.map((berth, at) => (at === index ? { ...berth, ...value } : berth)))
  const filled = (berth: CompetitionBerth) =>
    ws.plan.entrants.filter(
      (entry) =>
        entry.source?.tournamentId === berth.tournamentId &&
        entry.source.place >= berth.place &&
        entry.source.place <= (berth.placeTo ?? berth.place),
    ).length

  async function fill(index: number) {
    const berth = berths[index]
    if (!berth?.tournamentId) return
    setFilling(index)
    setNote("")
    try {
      const source = await tournamentApi.read("tournaments", berth.tournamentId)
      const result = fillBerth(ws.plan, berth, source.content.placements)
      for (const team of result.added) ws.rememberTeam(team.id, team.name)
      if (result.added.length || result.linked) ws.changeAll({ entrants: result.entrants, stages: result.stages })
      setNote(
        result.added.length || result.linked || !result.missing
          ? `Đã thêm ${result.added.length} đội, ghi nguồn cho ${result.linked} đội.` +
              (result.missing ? ` ${result.missing} hạng chưa có đội trong bảng xếp hạng cuối của giải nguồn.` : "")
          : "Giải nguồn chưa có bảng xếp hạng cuối gắn đội. Ghi ở Chung cuộc của giải đó, hoặc chọn nguồn cho từng đội.",
      )
    } catch (error) {
      setNote(tournamentError(error))
    } finally {
      setFilling(null)
    }
  }

  return (
    <SheetSection
      title="Suất tham dự"
      action={
        ws.canEdit && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setBerths([...berths, { tournamentId: "", place: 1, placeTo: null }])}
          >
            <Plus aria-hidden /> Thêm suất
          </Button>
        )
      }
    >
      <ul className="divide-y">
        {berths.map((berth, index) => (
          <li key={index} className="space-y-3 px-5 py-3">
            {ws.canEdit ? (
              <>
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1">
                    <RecordPicker
                      kind="tournaments"
                      compact
                      value={berth.tournamentId || null}
                      label="Giải nguồn"
                      exclude={[ws.entry.id]}
                      onChange={(id) => patch(index, { tournamentId: id })}
                    />
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Bỏ suất này"
                    onClick={() => setBerths(berths.filter((_, at) => at !== index))}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-[5rem_5rem_minmax(0,1fr)_minmax(0,1fr)]">
                  <Labelled label="Từ hạng">
                    <Input
                      type="number"
                      min={1}
                      max={128}
                      value={berth.place || ""}
                      onChange={(event) => patch(index, { place: Number(event.target.value) })}
                    />
                  </Labelled>
                  <Labelled label="Đến hạng">
                    <Input
                      type="number"
                      min={1}
                      max={128}
                      placeholder="—"
                      value={berth.placeTo ?? ""}
                      onChange={(event) =>
                        patch(index, { placeTo: event.target.value ? Number(event.target.value) : null })
                      }
                    />
                  </Labelled>
                  <Labelled label="Vào giai đoạn">
                    <NativeSelect
                      className="w-full"
                      value={berth.stageCode ?? ""}
                      onChange={(event) => patch(index, { stageCode: event.target.value || null })}
                    >
                      <option value="">Từ đầu giải</option>
                      {ws.plan.stages.map((stage) => (
                        <option key={stage.code} value={stage.code}>
                          {stage.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </Labelled>
                  <Labelled label="Tên suất">
                    <Input
                      placeholder="Nếu có"
                      maxLength={200}
                      value={berth.label ?? ""}
                      onChange={(event) => patch(index, { label: event.target.value || null })}
                    />
                  </Labelled>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <Chip tone="gold" title={placeWords(berth.place, berth.placeTo, names[berth.tournamentId])}>
                  {placeOrdinals(berth.place, berth.placeTo)}
                </Chip>
                <span className="type-body min-w-0">{names[berth.tournamentId]}</span>
                <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
                <span className="type-body">{stageName(berth.stageCode) ?? "Từ đầu giải"}</span>
                {berth.label && <Chip>{berth.label}</Chip>}
              </div>
            )}
            {berth.tournamentId && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="type-meta">
                  {filled(berth)}/{(berth.placeTo ?? berth.place) - berth.place + 1} đội đã vào
                </span>
                {ws.canEdit && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={filling !== null}
                    onClick={() => void fill(index)}
                  >
                    <ListPlus aria-hidden /> {filling === index ? "Đang đọc…" : "Điền đội theo thứ hạng"}
                  </Button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      {!berths.length && <p className="type-meta px-5 pb-4">Chưa có</p>}
      {issue && <p className="type-meta px-5 pb-3 text-destructive">{issue}</p>}
      {note && (
        <p className="type-meta px-5 pb-3" role="status">
          {note}
        </p>
      )}
    </SheetSection>
  )
}

/** A field with its name above it. */
function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5">
      <span className="type-label">{label}</span>
      {children}
    </label>
  )
}

/** The later competitions that take teams from this one's places, as the last read found them. */
export function OnwardPanel({ ws }: { ws: Workspace }) {
  // The best places first, as a "qualifies to" column reads, whatever the order the competitions are played in.
  const first = (line: QualificationOnward) =>
    Math.min(Infinity, ...line.berths.map((berth) => berth.place), ...line.teams.map((seat) => seat.place))
  const onward = [...(ws.entry.qualification?.onward ?? [])].sort((a, b) => first(a) - first(b))
  if (!onward.length) return null
  return (
    <SheetSection title="Đi tiếp" meta="Giải sau lấy đội theo thứ hạng của giải này">
      <ul className="pb-2">
        {onward.map((line) => (
          <li key={line.competition.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-2">
            {line.berths.map((berth, index) => (
              <Chip
                key={index}
                tone="gold"
                title={placeWords(berth.place, berth.placeTo, ws.entry.content.tournament.name)}
              >
                {placeOrdinals(berth.place, berth.placeTo)}
              </Chip>
            ))}
            <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
            <span className="type-body">{line.competition.name}</span>
            {line.berths
              .map((berth) => berth.stageCode && line.stages[berth.stageCode])
              .filter(Boolean)
              .map((name) => (
                <Chip key={name as string}>{name}</Chip>
              ))}
            {!line.competition.published && <Chip tone="warn">Bản nháp</Chip>}
            <span className="type-meta">{line.teams.length} đội đã vào</span>
          </li>
        ))}
      </ul>
    </SheetSection>
  )
}
