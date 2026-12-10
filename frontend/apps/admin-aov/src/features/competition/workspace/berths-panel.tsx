import { useState } from "react"
import type { CompetitionBerth, QualificationLinks, QualificationOnward } from "@aov/community-contracts"
import { placeOrdinals } from "@aov/community-contracts"
import { useQueries } from "@tanstack/react-query"
import { ArrowRight, ListPlus, Pencil, Ticket, Trash2, Waypoints } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { NativeSelect } from "@/components/native-select"
import { tournamentApi, tournamentError, tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { RecordPicker } from "@/features/tournaments/components/record-picker"
import { Chip, Panel, type Workspace } from "./parts"
import { berthSources, berthsIssue, fillBerth, placeWords } from "./qualification-model"
import { MetaCount } from "@aov/ui/components/meta-facts"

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
  const [editing, setEditing] = useState(false)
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
          : "Giải nguồn chưa có bảng xếp hạng cuối gắn đội. Ghi ở bước Kết thúc của giải đó, hoặc chọn nguồn cho từng đội.",
      )
    } catch (error) {
      setNote(tournamentError(error))
    } finally {
      setFilling(null)
    }
  }

  if (!berths.length && !ws.canEdit) return null
  return (
    <Panel
      title={
        <>
          Suất tham dự
          <MetaCount value={berths.length} />
        </>
      }
      icon={Ticket}
      meta={berths.length ? undefined : "Giải lấy đội theo thứ hạng của giải khác"}
      action={
        ws.canEdit && (
          <Button type="button" variant="outline" onClick={() => setEditing(!editing)}>
            <Pencil aria-hidden /> {editing ? "Xong" : "Sửa suất"}
          </Button>
        )
      }
    >
      <ul className="divide-y">
        {berths.map((berth, index) => (
          <li key={index} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
            {editing && ws.canEdit ? (
              <>
                <span className="w-64">
                  <RecordPicker
                    kind="tournaments"
                    compact
                    value={berth.tournamentId || null}
                    label="Giải nguồn"
                    exclude={[ws.entry.id]}
                    onChange={(id) => patch(index, { tournamentId: id })}
                  />
                </span>
                <span className="type-meta">hạng</span>
                <Input
                  aria-label="Hạng đầu"
                  type="number"
                  min={1}
                  max={128}
                  className="w-20"
                  value={berth.place || ""}
                  onChange={(event) => patch(index, { place: Number(event.target.value) })}
                />
                <span className="type-meta">đến</span>
                <Input
                  aria-label="Hạng cuối"
                  type="number"
                  min={1}
                  max={128}
                  className="w-20"
                  placeholder="—"
                  value={berth.placeTo ?? ""}
                  onChange={(event) =>
                    patch(index, { placeTo: event.target.value ? Number(event.target.value) : null })
                  }
                />
                <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
                <NativeSelect
                  aria-label="Giai đoạn bắt đầu"
                  className="w-44"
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
                <Input
                  aria-label="Tên suất"
                  placeholder="Tên suất, nếu có"
                  className="w-40"
                  maxLength={200}
                  value={berth.label ?? ""}
                  onChange={(event) => patch(index, { label: event.target.value || null })}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Bỏ suất này"
                  onClick={() => setBerths(berths.filter((_, at) => at !== index))}
                >
                  <Trash2 aria-hidden />
                </Button>
              </>
            ) : (
              <>
                <Chip tone="gold" title={placeWords(berth.place, berth.placeTo, names[berth.tournamentId])}>
                  {placeOrdinals(berth.place, berth.placeTo)}
                </Chip>
                <span className="type-body min-w-0">{names[berth.tournamentId]}</span>
                <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
                <span className="type-body">{stageName(berth.stageCode) ?? "Từ đầu giải"}</span>
                {berth.label && <Chip>{berth.label}</Chip>}
                <span className="type-meta">
                  {filled(berth)}/{(berth.placeTo ?? berth.place) - berth.place + 1} đội đã vào
                </span>
              </>
            )}
            {ws.canEdit && berth.tournamentId && (
              <Button
                type="button"
                variant="ghost"
                className="ml-auto"
                disabled={filling !== null}
                onClick={() => void fill(index)}
              >
                <ListPlus aria-hidden /> {filling === index ? "Đang đọc…" : "Điền đội theo thứ hạng"}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {editing && ws.canEdit && (
        <div className="flex flex-wrap items-center gap-3 border-t bg-muted/30 px-4 py-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => setBerths([...berths, { tournamentId: "", place: 1, placeTo: null }])}
          >
            <Ticket aria-hidden /> Thêm suất
          </Button>
          {issue && <span className="type-meta text-destructive">{issue}</span>}
        </div>
      )}
      {!berths.length && !editing && (
        <p className="type-body px-4 py-3 text-muted-foreground">
          Chưa có suất. Ghi như "hạng 1-4 ĐTDV Mùa Đông 2026 vào Vòng Thụy Sĩ" để Stream ghi nguồn cho từng đội.
        </p>
      )}
      {note && (
        <p className="type-meta border-t px-4 py-2" role="status">
          {note}
        </p>
      )}
    </Panel>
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
    <Panel title="Đi tiếp" icon={Waypoints} meta="Giải sau lấy đội theo thứ hạng của giải này">
      <ul className="divide-y">
        {onward.map((line) => (
          <li key={line.competition.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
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
    </Panel>
  )
}
