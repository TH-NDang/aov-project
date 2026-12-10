import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { CalendarDays, ExternalLink, Pencil } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { cn } from "@aov/ui/lib/utils"
import { backendRequest } from "@/app/auth/session"
import { confirmAction } from "@/components/confirm-dialog"
import { NativeSelect } from "@/components/native-select"
import { errorMessage } from "@/lib/api/errors"
import { createPublishingApi, publishingKeys, type ReleaseDate, type ReleasePrecision } from "@/lib/api/publishing-api"

const api = createPublishingApi(backendRequest)

/** Release dates are read for the Vietnamese market first; the data is kept per market so others can follow. */
const RELEASE_REGION = "VN"

const precisionLabels: Record<ReleasePrecision, string> = {
  DAY: "Biết ngày",
  MONTH: "Chỉ biết tháng",
  YEAR: "Chỉ biết năm",
}

/** The hero's release dates and its skins', read once for the hero. */
export function useHeroReleases(heroId?: string) {
  return useQuery({
    queryKey: publishingKeys.releases(heroId ?? "", RELEASE_REGION),
    queryFn: () => api.releases(heroId!, RELEASE_REGION),
    enabled: !!heroId,
    staleTime: 60000,
    retry: false,
  })
}

/** A release as precisely as it is known: a day, a month and year, or a year. */
export function releaseText(value: Pick<ReleaseDate, "releasedOn" | "datePrecision">) {
  if (value.datePrecision === "YEAR") return `năm ${value.releasedOn.slice(0, 4)}`
  if (value.datePrecision === "MONTH")
    return `tháng ${Number(value.releasedOn.slice(5, 7))}/${value.releasedOn.slice(0, 4)}`
  return formatCalendarDate(value.releasedOn)
}

/** What the date field holds for a precision: yyyy-mm-dd, yyyy-mm or yyyy. */
function fieldValue(releasedOn: string, precision: ReleasePrecision) {
  return precision === "DAY" ? releasedOn : precision === "MONTH" ? releasedOn.slice(0, 7) : releasedOn.slice(0, 4)
}

/** The day stored for a field value: the first of the month or the year when only those are known. */
function storedDay(value: string, precision: ReleasePrecision) {
  return precision === "DAY" ? value : precision === "MONTH" ? `${value}-01` : `${value}-01-01`
}

/**
 * When the hero, or one of its skins, came out in Vietnam: one line with the date and its source, or a small form.
 * It follows the game rather than a patch, so saving needs no draft and the Wiki shows it at once.
 */
export function ReleaseDateEditor({
  heroId,
  skinKey = null,
  canWrite,
  className,
}: {
  heroId: string
  /** The skin whose date this is; none for the hero itself. */
  skinKey?: string | null
  canWrite: boolean
  className?: string
}) {
  const client = useQueryClient()
  const releases = useHeroReleases(heroId)
  const value = skinKey
    ? releases.data?.skins.find((row) => row.skinKey === skinKey)
    : (releases.data?.hero ?? undefined)
  const subject = skinKey ? "trang phục" : "tướng"
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ precision: "MONTH" as ReleasePrecision, date: "", sourceUrl: "", note: "" })
  const refresh = () => client.invalidateQueries({ queryKey: publishingKeys.releases(heroId, RELEASE_REGION) })
  const save = useMutation({
    mutationFn: () =>
      api.saveRelease(heroId, skinKey, RELEASE_REGION, {
        releasedOn: storedDay(form.date, form.precision),
        datePrecision: form.precision,
        sourceUrl: form.sourceUrl.trim() || null,
        note: form.note.trim() || null,
        expectedVersion: value?.version ?? null,
      }),
    meta: { silent: true, successMessage: `Đã lưu ngày ra mắt của ${subject}.` },
    onSuccess: async () => {
      await refresh()
      setEditing(false)
    },
  })
  const remove = useMutation({
    mutationFn: (version: number) => api.deleteRelease(heroId, skinKey, RELEASE_REGION, version),
    meta: { successMessage: `Đã xóa ngày ra mắt của ${subject}.` },
    onSuccess: async () => {
      await refresh()
      setEditing(false)
    },
  })

  const open = () => {
    const precision = value?.datePrecision ?? "MONTH"
    setForm({
      precision,
      date: value ? fieldValue(value.releasedOn, precision) : "",
      sourceUrl: value?.sourceUrl ?? "",
      note: value?.note ?? "",
    })
    save.reset()
    setEditing(true)
  }
  const changePrecision = (precision: ReleasePrecision) => {
    const kept = form.date ? storedDay(form.date, form.precision) : ""
    setForm({ ...form, precision, date: kept ? fieldValue(kept, precision) : "" })
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    save.mutate()
  }
  const busy = save.isPending || remove.isPending

  if (editing)
    return (
      <form
        className={cn("grid gap-3 rounded-lg border p-3", className)}
        aria-label={`Ngày ra mắt của ${subject}`}
        onSubmit={submit}
      >
        <p className="type-label">Ngày ra mắt ở Việt Nam</p>
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1">
            <span className="type-label">Độ chính xác</span>
            <NativeSelect
              className="w-full"
              value={form.precision}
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
            <span className="type-label">
              {form.precision === "DAY" ? "Ngày" : form.precision === "MONTH" ? "Tháng" : "Năm"}
            </span>
            <Input
              required
              type={form.precision === "DAY" ? "date" : form.precision === "MONTH" ? "month" : "number"}
              min={form.precision === "YEAR" ? 2016 : undefined}
              max={form.precision === "YEAR" ? 2100 : undefined}
              placeholder={form.precision === "MONTH" ? "2026-11" : undefined}
              pattern={form.precision === "MONTH" ? "\\d{4}-\\d{2}" : undefined}
              value={form.date}
              onChange={(event) => setForm({ ...form, date: event.target.value })}
            />
          </label>
        </div>
        <label className="grid gap-1">
          <span className="type-label">Nguồn</span>
          <Input
            type="url"
            placeholder="https://lienquan.garena.vn/…"
            maxLength={2048}
            value={form.sourceUrl}
            onChange={(event) => setForm({ ...form, sourceUrl: event.target.value })}
          />
        </label>
        <label className="grid gap-1">
          <span className="type-label">Ghi chú nội bộ</span>
          <Input
            maxLength={500}
            value={form.note}
            onChange={(event) => setForm({ ...form, note: event.target.value })}
          />
        </label>
        {save.isError && (
          <p role="alert" className="type-meta text-destructive">
            {errorMessage(save.error)}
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
          <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={busy}>
            Hủy
          </Button>
          <Button type="submit" size="sm" disabled={busy}>
            Lưu
          </Button>
        </div>
      </form>
    )

  return (
    <div className={cn("type-meta flex flex-wrap items-center gap-x-1.5", className)}>
      <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />
      {value ? (
        <>
          <span>
            Ra mắt ở Việt Nam <strong className="font-semibold text-foreground">{releaseText(value)}</strong>
          </span>
          {value.sourceUrl && (
            <a
              href={value.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 underline-offset-2 hover:underline"
              title={value.sourceUrl}
            >
              nguồn
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          )}
          {value.note && <span title={value.note}>· {value.note}</span>}
        </>
      ) : (
        <span>{releases.isError ? "Chưa tải được ngày ra mắt." : "Chưa có ngày ra mắt ở Việt Nam."}</span>
      )}
      {canWrite && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7 shrink-0"
          aria-label={`Chỉnh sửa ngày ra mắt của ${subject}`}
          title={`Chỉnh sửa ngày ra mắt của ${subject}`}
          data-direct-edit
          disabled={releases.isPending}
          onClick={open}
        >
          <Pencil className="size-3.5" />
        </Button>
      )}
    </div>
  )
}
