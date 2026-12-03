import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowRight, ExternalLink, Pencil, Plus, Trash2, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { Textarea } from "@aov/ui/components/textarea"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@aov/ui/components/sheet"
import { cn } from "@aov/ui/lib/utils"
import { backendRequest } from "@/app/auth/session"
import { confirmAction } from "@/components/confirm-dialog"
import { NativeSelect } from "@/components/native-select"
import { errorMessage } from "@/lib/api/errors"
import { publishingKeys } from "@/lib/api/publishing-api"
import { usePublicationOverview } from "../../api/publication-overview"
import { AssetPicker } from "../assets/asset-picker"
import { HeroAsset } from "../editing/hero-asset"
import {
  MAX_MOMENT_IMAGES,
  MOMENT_KINDS,
  MOMENT_LOCALES,
  MOMENT_PRECISIONS,
  momentDateText,
  momentForm,
  momentPayload,
  momentProblem,
  momentTitle,
  namesFormer,
  patchFirstDay,
  type HeroMoment,
  type MomentForm,
  type MomentKind,
  type MomentPrecision,
} from "../../model/story/hero-moments"

const KIND_LABEL = Object.fromEntries(MOMENT_KINDS.map(({ key, label }) => [key, label])) as Record<MomentKind, string>

/** The kinds of picture a moment shows: old art, an old skin, the old skill icons, or anything else. */
const IMAGE_TYPES = [
  { value: "HERO_SPLASH", label: "Ảnh nền" },
  { value: "HERO_SKIN_ART", label: "Ảnh trang phục" },
  { value: "HERO_SKILL_ICON", label: "Biểu tượng kỹ năng" },
  { value: "HERO_PORTRAIT", label: "Chân dung" },
  { value: "HERO_HEAD", label: "Ảnh đại diện" },
  { value: "OTHER", label: "Khác" },
]

const momentsPath = (heroId: string) => `/admin/heroes/${encodeURIComponent(heroId)}/history`

/**
 * The hero's memorable moments (ADR-044): the hero it replaced, a former name, an old look and other moments. They show
 * at once in the Wiki's History section, beside the releases and reworks read from the patch changes.
 */
export function HeroMoments({
  heroId,
  name,
  locale,
  canWrite,
}: {
  heroId: string
  name: string
  locale: string
  canWrite: boolean
}) {
  const queryClient = useQueryClient()
  const moments = useQuery({
    queryKey: publishingKeys.moments(heroId),
    queryFn: () => backendRequest<{ items: HeroMoment[] }>(momentsPath(heroId)),
  })
  const [editing, setEditing] = useState<HeroMoment | "new" | null>(null)
  const [error, setError] = useState("")
  const remove = useMutation({
    mutationFn: (moment: HeroMoment) =>
      backendRequest(`${momentsPath(heroId)}/${moment.id}?expectedVersion=${moment.version}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: publishingKeys.moments(heroId) }),
    onError: (failure) => setError(errorMessage(failure)),
    meta: { silent: true },
  })

  if (moments.isPending) return <p className="type-meta">Đang tải lịch sử…</p>
  if (moments.isError)
    return (
      <p role="alert" className="type-body text-destructive">
        {errorMessage(moments.error)}
      </p>
    )

  const items = moments.data.items
  return (
    <div className="min-w-0 space-y-3" aria-label="Lịch sử đáng nhớ của tướng">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <p className="type-meta min-w-0 flex-1">
          Hiện ngay ở mục Lịch sử trên Wiki. Ra mắt và làm lại đã tự lấy từ thay đổi theo patch.
        </p>
        {canWrite && (
          <Button type="button" size="sm" variant="outline" onClick={() => setEditing("new")}>
            <Plus aria-hidden className="size-4" /> Thêm dấu ấn
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="type-body text-destructive">
          {error}
        </p>
      )}
      {items.length ? (
        <ol className="grid gap-2">
          {items.map((moment) => (
            <li key={moment.id} className="flex min-w-0 gap-3 rounded-lg border p-3">
              <div className="grid w-20 shrink-0 content-start gap-0.5">
                <span className="type-label tabular-nums">{momentDateText(moment)}</span>
                <span className="type-meta">{KIND_LABEL[moment.kind]}</span>
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                {moment.formerName && (
                  <p className="type-body flex flex-wrap items-center gap-1.5">
                    <s className="text-muted-foreground">{moment.formerName}</s>
                    <ArrowRight aria-hidden className="size-3.5" />
                    <span>{name}</span>
                  </p>
                )}
                <p className="type-body break-words">{momentTitle(moment, locale)}</p>
                {moment.images.length > 0 && (
                  <ul className="flex flex-wrap gap-1.5" aria-label="Ảnh">
                    {moment.images.map((image) => (
                      <li key={image.assetId} className="size-12 overflow-hidden rounded-md border bg-muted/30">
                        <HeroAsset id={image.assetId} alt={image.label ?? ""} className="size-full" preview />
                      </li>
                    ))}
                  </ul>
                )}
                {moment.sourceUrl && (
                  <a
                    href={moment.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="type-meta inline-flex items-center gap-1 text-primary hover:underline"
                  >
                    <ExternalLink aria-hidden className="size-3.5" /> Nguồn
                  </a>
                )}
              </div>
              {canWrite && (
                <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label="Sửa dấu ấn"
                    title="Sửa"
                    onClick={() => setEditing(moment)}
                  >
                    <Pencil aria-hidden className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label="Xóa dấu ấn"
                    title="Xóa"
                    disabled={remove.isPending}
                    onClick={async () => {
                      const accepted = await confirmAction({
                        title: "Xóa dấu ấn này?",
                        description: "Wiki sẽ không còn hiện nó. Ảnh vẫn còn trong Quản lý tệp.",
                        confirmLabel: "Xóa",
                      })
                      if (accepted) {
                        setError("")
                        remove.mutate(moment)
                      }
                    }}
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="type-body text-muted-foreground">Chưa có dấu ấn nào.</p>
      )}
      <MomentSheet
        key={editing === "new" ? "new" : (editing?.id ?? "closed")}
        heroId={heroId}
        moment={editing}
        onClose={() => setEditing(null)}
      />
    </div>
  )
}

/** Adds or changes one moment; saved at once, without a draft. */
function MomentSheet({
  heroId,
  moment,
  onClose,
}: {
  heroId: string
  moment: HeroMoment | "new" | null
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const existing = moment && moment !== "new" ? moment : undefined
  const [form, setForm] = useState<MomentForm>(() => momentForm(existing))
  const [imageType, setImageType] = useState("HERO_SPLASH")
  const [error, setError] = useState("")
  const overview = usePublicationOverview()
  const variants = [...(overview.data?.variants ?? [])].sort((a, b) => b.rulesetOrdinal - a.rulesetOrdinal)
  const save = useMutation({
    mutationFn: () =>
      backendRequest(existing ? `/admin/heroes/${heroId}/history/${existing.id}` : `/admin/heroes/${heroId}/history`, {
        method: existing ? "PUT" : "POST",
        body: JSON.stringify(momentPayload(form, existing?.version)),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: publishingKeys.moments(heroId) })
      onClose()
    },
    onError: (failure) => setError(errorMessage(failure)),
    meta: { silent: true },
  })
  const set = (patch: Partial<MomentForm>) => setForm((current) => ({ ...current, ...patch }))
  const setText = (locale: string, patch: Partial<{ title: string; body: string }>) =>
    setForm((current) => ({
      ...current,
      texts: { ...current.texts, [locale]: { ...(current.texts[locale] ?? { title: "", body: "" }), ...patch } },
    }))
  const busy = save.isPending

  return (
    <Sheet open={!!moment} onOpenChange={(open) => !open && !busy && onClose()}>
      <SheetContent side="right" className="w-[min(520px,96vw)] sm:max-w-none">
        <SheetHeader>
          <SheetTitle>{existing ? "Sửa dấu ấn" : "Thêm dấu ấn"}</SheetTitle>
          <SheetDescription>Có hiệu lực ngay trên Wiki, không cần xuất bản lại tướng.</SheetDescription>
        </SheetHeader>
        <form
          className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto px-4 pb-6"
          onSubmit={(event) => {
            event.preventDefault()
            const problem = momentProblem(form)
            setError(problem)
            if (!problem) save.mutate()
          }}
        >
          <label className="grid gap-1.5">
            <span className="type-label">Loại</span>
            <NativeSelect
              className="w-full"
              value={form.kind}
              disabled={busy}
              onChange={(event) => set({ kind: event.target.value as MomentKind })}
            >
              {MOMENT_KINDS.map(({ key, label }) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </NativeSelect>
            <span className="type-meta">{MOMENT_KINDS.find(({ key }) => key === form.kind)?.hint}</span>
          </label>
          {namesFormer(form.kind) && (
            <label className="grid gap-1.5">
              <span className="type-label">{form.kind === "REPLACED" ? "Tướng cũ" : "Tên cũ"}</span>
              <Input
                maxLength={80}
                placeholder={form.kind === "REPLACED" ? "Ví dụ: Batman" : "Tên trước khi đổi"}
                value={form.formerName}
                disabled={busy}
                onChange={(event) => set({ formerName: event.target.value })}
              />
            </label>
          )}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <label className="grid gap-1.5">
              <span className="type-label">Ngày</span>
              <Input
                type="date"
                value={form.happenedOn}
                disabled={busy}
                onChange={(event) => set({ happenedOn: event.target.value })}
              />
            </label>
            <label className="grid gap-1.5">
              <span className="type-label">Biết tới</span>
              <NativeSelect
                value={form.datePrecision}
                disabled={busy}
                onChange={(event) => set({ datePrecision: event.target.value as MomentPrecision })}
              >
                {MOMENT_PRECISIONS.map(({ key, label }) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
            </label>
          </div>
          <label className="grid gap-1.5">
            <span className="type-label">Patch</span>
            <NativeSelect
              className="w-full"
              value={form.patchVariantId}
              disabled={busy}
              onChange={(event) => {
                const variant = variants.find((item) => item.id === event.target.value)
                // A patch picked before a day is set brings its own day.
                const day =
                  !form.happenedOn && variant ? patchFirstDay(overview.data?.releases ?? [], variant) : form.happenedOn
                set({ patchVariantId: event.target.value, happenedOn: day })
              }}
            >
              <option value="">Không gắn patch</option>
              {variants.map((variant) => (
                <option key={variant.id} value={variant.id}>
                  {variant.patchTitle || variant.patchCode}
                </option>
              ))}
            </NativeSelect>
          </label>
          {MOMENT_LOCALES.map(({ locale, label }) => (
            <fieldset key={locale} className="grid gap-1.5 rounded-lg border p-3">
              <legend className="type-label px-1">{label}</legend>
              <Input
                aria-label={`Tiêu đề · ${label}`}
                maxLength={120}
                placeholder="Tiêu đề"
                value={form.texts[locale]?.title ?? ""}
                disabled={busy}
                onChange={(event) => setText(locale, { title: event.target.value })}
              />
              <Textarea
                aria-label={`Nội dung · ${label}`}
                maxLength={2000}
                rows={3}
                placeholder="Kể ngắn chuyện gì đã xảy ra"
                value={form.texts[locale]?.body ?? ""}
                disabled={busy}
                onChange={(event) => setText(locale, { body: event.target.value })}
              />
            </fieldset>
          ))}
          <label className="grid gap-1.5">
            <span className="type-label">Nguồn</span>
            <Input
              type="url"
              maxLength={2048}
              placeholder="https://liquipedia.net/…"
              value={form.sourceUrl}
              disabled={busy}
              onChange={(event) => set({ sourceUrl: event.target.value })}
            />
          </label>
          <div className="grid gap-2">
            <span className="type-label">
              Ảnh ({form.images.length}/{MAX_MOMENT_IMAGES})
            </span>
            {form.images.length > 0 && (
              <ul className="grid gap-2">
                {form.images.map((image, index) => (
                  <li key={image.assetId} className="flex items-center gap-2">
                    <span className="size-12 shrink-0 overflow-hidden rounded-md border bg-muted/30">
                      <HeroAsset id={image.assetId} alt="" className="size-full" />
                    </span>
                    <Input
                      aria-label="Chú thích ảnh"
                      maxLength={80}
                      placeholder="Chú thích, ví dụ: Ảnh mặc định cũ"
                      value={image.label}
                      disabled={busy}
                      onChange={(event) =>
                        set({
                          images: form.images.map((item, at) =>
                            at === index ? { ...item, label: event.target.value } : item,
                          ),
                        })
                      }
                    />
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Bỏ ảnh"
                      disabled={busy}
                      onClick={() => set({ images: form.images.filter((_, at) => at !== index) })}
                    >
                      <X aria-hidden className="size-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {form.images.length < MAX_MOMENT_IMAGES && (
              <div className={cn("grid gap-2 rounded-lg border border-dashed p-3", busy && "opacity-60")}>
                <NativeSelect
                  aria-label="Loại ảnh trong kho"
                  className="w-full"
                  value={imageType}
                  disabled={busy}
                  onChange={(event) => setImageType(event.target.value)}
                >
                  {IMAGE_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </NativeSelect>
                <AssetPicker
                  key={`${imageType}:${form.images.length}`}
                  semanticType={imageType}
                  value={null}
                  onChange={(assetId) =>
                    setForm((current) =>
                      current.images.some((image) => image.assetId === assetId) ||
                      current.images.length >= MAX_MOMENT_IMAGES
                        ? current
                        : { ...current, images: [...current.images, { assetId, label: "" }] },
                    )
                  }
                />
              </div>
            )}
          </div>
          {error && (
            <p role="alert" className="type-body text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? "Đang lưu…" : existing ? "Lưu" : "Thêm"}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
