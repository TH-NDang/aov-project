import { useState, type FormEvent } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Plus, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Checkbox } from "@aov/ui/components/checkbox"
import { Input } from "@aov/ui/components/input"
import { cn } from "@aov/ui/lib/utils"
import { backendRequest } from "@/app/auth/session"
import { confirmAction } from "@/components/confirm-dialog"
import { NativeSelect } from "@/components/native-select"
import { errorMessage } from "@/lib/api/errors"
import {
  createPublishingApi,
  publishingKeys,
  type ReleaseDate,
  type ReleasePrecision,
  type ReleaseSourceKind,
} from "@/lib/api/publishing-api"
import {
  fieldValue,
  MAX_RELEASE_SOURCES,
  onlyCrossChecks,
  precisionLabels,
  RELEASE_REGION,
  sourceDrafts,
  sourceKindLabels,
  sourcesToSave,
  storedDay,
  type SourceDraft,
} from "../../model/release-dates"
import "./release-form.css"

const api = createPublishingApi(backendRequest)

const RELEASE_READS = publishingKeys.allReleases

const emptySource = (kind: ReleaseSourceKind): SourceDraft => ({ kind, url: "", note: "" })

/**
 * The form of a release date: how much of it is known, the date, where it was read (one row per source, the one the
 * date rests on first), an internal note, and whether the editor has checked it against those sources.
 */
export function ReleaseForm({
  heroId,
  skinKey,
  value,
  subject,
  onClose,
  className,
}: {
  heroId: string
  skinKey: string | null
  /** The release recorded now; none for a first date. */
  value?: ReleaseDate | null
  /** What the date belongs to, as messages name it: the word for a hero or a skin, or the entry's own name. */
  subject: string
  onClose: () => void
  className?: string
}) {
  const client = useQueryClient()
  const startPrecision = value?.datePrecision ?? "MONTH"
  const [precision, setPrecision] = useState<ReleasePrecision>(startPrecision)
  const [date, setDate] = useState(value ? fieldValue(value.releasedOn, startPrecision) : "")
  const [sources, setSources] = useState<SourceDraft[]>(() =>
    value?.sources.length ? sourceDrafts(value.sources) : [emptySource("PATCH_NOTE")],
  )
  const [note, setNote] = useState(value?.note ?? "")
  // Saving by hand is usually the editor's own check; they untick it to leave the date waiting for review.
  const [reviewed, setReviewed] = useState(true)
  const [problem, setProblem] = useState<string | null>(null)
  const refresh = () => client.invalidateQueries({ queryKey: RELEASE_READS })
  const save = useMutation({
    mutationFn: (body: Parameters<typeof api.saveRelease>[3]) => api.saveRelease(heroId, skinKey, RELEASE_REGION, body),
    meta: { silent: true, successMessage: `Đã lưu ngày ra mắt của ${subject}.` },
    onSuccess: async () => {
      await refresh()
      onClose()
    },
  })
  const remove = useMutation({
    mutationFn: (version: number) => api.deleteRelease(heroId, skinKey, RELEASE_REGION, version),
    meta: { successMessage: `Đã xóa ngày ra mắt của ${subject}.` },
    onSuccess: async () => {
      await refresh()
      onClose()
    },
  })
  const busy = save.isPending || remove.isPending

  const changePrecision = (next: ReleasePrecision) => {
    const kept = date ? storedDay(date, precision) : ""
    setPrecision(next)
    setDate(kept ? fieldValue(kept, next) : "")
  }
  const changeSource = (index: number, patch: Partial<SourceDraft>) =>
    setSources((rows) => rows.map((row, at) => (at === index ? { ...row, ...patch } : row)))
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const checked = sourcesToSave(sources)
    if ("problem" in checked) return setProblem(checked.problem)
    if (reviewed && onlyCrossChecks(checked.sources))
      return setProblem("Nguồn đối chiếu không đủ để duyệt: thêm một nguồn của Việt Nam hoặc bỏ dấu duyệt.")
    setProblem(null)
    save.mutate({
      releasedOn: storedDay(date, precision),
      datePrecision: precision,
      sources: checked.sources,
      note: note.trim() || null,
      reviewed,
      expectedVersion: value?.version ?? null,
    })
  }

  return (
    <form className={cn("rel-form", className)} aria-label={`Ngày ra mắt của ${subject}`} onSubmit={submit}>
      <p className="type-label">Ngày ra mắt ở Việt Nam</p>
      <div className="rel-form-date">
        <label className="grid gap-1">
          <span className="type-label">Độ chính xác</span>
          <NativeSelect
            className="w-full"
            value={precision}
            onChange={(event) => changePrecision(event.target.value as ReleasePrecision)}
          >
            {Object.entries(precisionLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="grid gap-1">
          <span className="type-label">{precision === "DAY" ? "Ngày" : precision === "MONTH" ? "Tháng" : "Năm"}</span>
          <Input
            required
            type={precision === "DAY" ? "date" : precision === "MONTH" ? "month" : "number"}
            min={precision === "YEAR" ? 2016 : undefined}
            max={precision === "YEAR" ? 2100 : undefined}
            placeholder={precision === "MONTH" ? "2026-11" : undefined}
            pattern={precision === "MONTH" ? "\\d{4}-\\d{2}" : undefined}
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>
      </div>

      <fieldset className="rel-sources">
        <legend className="type-label">Nguồn</legend>
        <p className="type-meta">Nguồn chính trước. Nguồn khu vực khác, Fandom chọn loại "Đối chiếu".</p>
        <ol className="rel-source-rows">
          {sources.map((source, index) => (
            <li key={index} className="rel-source-row">
              <NativeSelect
                aria-label={`Loại nguồn ${index + 1}`}
                value={source.kind}
                onChange={(event) => changeSource(index, { kind: event.target.value as ReleaseSourceKind })}
              >
                {Object.entries(sourceKindLabels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
              <Input
                aria-label={`Liên kết nguồn ${index + 1}`}
                type="url"
                inputMode="url"
                placeholder="https://lienquan.garena.vn/…"
                maxLength={2048}
                value={source.url}
                onChange={(event) => changeSource(index, { url: event.target.value })}
              />
              <Input
                aria-label={`Nguồn ${index + 1} cho thấy gì`}
                placeholder="Nguồn cho thấy gì (tên video, mục trong bài)"
                maxLength={200}
                value={source.note}
                onChange={(event) => changeSource(index, { note: event.target.value })}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label={`Bỏ nguồn ${index + 1}`}
                onClick={() => setSources((rows) => rows.filter((_, at) => at !== index))}
              >
                <X className="size-4" />
              </Button>
            </li>
          ))}
        </ol>
        {sources.length < MAX_RELEASE_SOURCES && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="justify-self-start"
            onClick={() => setSources((rows) => [...rows, emptySource(rows.length ? "CROSS_CHECK" : "PATCH_NOTE")])}
          >
            <Plus className="size-4" />
            Thêm nguồn
          </Button>
        )}
      </fieldset>

      <label className="grid gap-1">
        <span className="type-label">Ghi chú nội bộ</span>
        <Input maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
      <label className="rel-reviewed">
        <Checkbox checked={reviewed} onCheckedChange={(checked) => setReviewed(checked === true)} />
        <span className="type-body">Đã đối chiếu với nguồn (duyệt luôn)</span>
      </label>

      {(problem || save.isError) && (
        <p role="alert" className="type-meta text-destructive">
          {problem ?? errorMessage(save.error)}
        </p>
      )}
      <div className="flex items-center gap-2">
        {value && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive"
            disabled={busy}
            onClick={async () => {
              const accepted = await confirmAction({
                title: `Xóa ngày ra mắt của ${subject}?`,
                description: 'Wiki sẽ xếp mục này vào "Chưa rõ ngày ra mắt" cho tới khi có ngày mới.',
                confirmLabel: "Xóa ngày",
              })
              if (accepted) remove.mutate(value.version)
            }}
          >
            Xóa
          </Button>
        )}
        <span className="flex-1" />
        <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={busy}>
          Hủy
        </Button>
        <Button type="submit" size="sm" disabled={busy}>
          Lưu
        </Button>
      </div>
    </form>
  )
}
