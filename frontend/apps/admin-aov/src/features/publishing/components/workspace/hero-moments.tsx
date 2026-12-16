import { useMemo, useState, type CSSProperties, type ReactNode } from "react"
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowRight, ExternalLink, Pencil, Plus, Tag, Trash2, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { Textarea } from "@aov/ui/components/textarea"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@aov/ui/components/sheet"
import {
  HERO_HISTORY_KINDS,
  HERO_HISTORY_TONES,
  heroHistoryFilled,
  heroHistoryImageShape,
} from "@aov/ui/lib/hero-history"
import { cn } from "@aov/ui/lib/utils"
import { backendRequest } from "@/app/auth/session"
import { confirmAction } from "@/components/confirm-dialog"
import { NativeSelect } from "@/components/native-select"
import { errorMessage } from "@/lib/api/errors"
import { publishingKeys } from "@/lib/api/publishing-api"
import { usePublicationOverview } from "../../api/publication-overview"
import { AssetPicker } from "../assets/asset-picker"
import { HeroAsset } from "../editing/hero-asset"
import { heroContentAssetQuery } from "../../model/assets/hero-content-asset"
import {
  MAX_MOMENT_IMAGES,
  MOMENT_KINDS,
  MOMENT_LOCALES,
  mayLeaveDateOut,
  momentPrecisions,
  heroHistoryStops,
  marketPatchDay,
  momentDateText,
  momentForm,
  momentImageCaption,
  momentPayload,
  momentProblem,
  momentSkinOptions,
  momentText,
  namesFormer,
  patchFirstDay,
  type HeroMoment,
  type HistoryStop,
  type MomentForm,
  type MomentKind,
  type MomentFormPrecision,
  type PublicHeroChange,
} from "../../model/story/hero-moments"

/** The kinds of picture a moment shows: old art, an old skin, the old skill icons, or anything else. */
const IMAGE_TYPES = [
  { value: "HERO_SPLASH", label: "Ảnh nền" },
  { value: "HERO_SKIN_ART", label: "Ảnh trang phục" },
  { value: "HERO_SKILL_ICON", label: "Biểu tượng kỹ năng" },
  { value: "HERO_PORTRAIT", label: "Chân dung" },
  { value: "HERO_HEAD", label: "Ảnh đại diện" },
  { value: "OTHER", label: "Khác" },
]

const NO_SKINS: Parameters<typeof momentSkinOptions>[0] = []

const momentsPath = (heroId: string) => `/admin/heroes/${encodeURIComponent(heroId)}/history`

/**
 * The hero's memorable moments (ADR-044) on the same timeline as the Wiki's History section: the releases and reworks
 * it reads from the patch changes, and the moments editors write (the hero it replaced, a former name, an old look),
 * oldest first. Only the written ones can be changed here; they show on the Wiki at once.
 */
export function HeroMoments({
  heroId,
  name,
  locale,
  canWrite,
  skins = NO_SKINS,
}: {
  heroId: string
  name: string
  locale: string
  canWrite: boolean
  /** The hero's skins, which a picture of a moment may name. */
  skins?: Parameters<typeof momentSkinOptions>[0]
}) {
  const queryClient = useQueryClient()
  const moments = useQuery({
    queryKey: publishingKeys.moments(heroId),
    queryFn: () => backendRequest<{ items: HeroMoment[] }>(momentsPath(heroId)),
  })
  const changes = useQuery({
    queryKey: publishingKeys.wikiChanges(heroId, locale),
    queryFn: ({ signal }) => loadWikiChanges(heroId, locale, signal),
    staleTime: 60_000,
    retry: 1,
    meta: { silent: true },
  })
  const overview = usePublicationOverview()
  const [editing, setEditing] = useState<HeroMoment | "new" | null>(null)
  const [error, setError] = useState("")
  const remove = useMutation({
    mutationFn: (moment: HeroMoment) =>
      backendRequest(`${momentsPath(heroId)}/${moment.id}?expectedVersion=${moment.version}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: publishingKeys.moments(heroId) }),
    onError: (failure) => setError(errorMessage(failure)),
    meta: { silent: true },
  })
  const patchDay = useMemo(() => marketPatchDay(overview.data, "VN"), [overview.data])
  const skinOptions = useMemo(() => momentSkinOptions(skins), [skins])
  const skinNames = useMemo(() => new Map(skinOptions.map((skin) => [skin.key, skin.name])), [skinOptions])
  const stops = useMemo(
    () => heroHistoryStops(moments.data?.items ?? [], changes.data ?? [], patchDay),
    [moments.data, changes.data, patchDay],
  )

  if (moments.isPending || changes.isPending) return <p className="type-meta">Đang tải lịch sử…</p>
  if (moments.isError)
    return (
      <p role="alert" className="type-body text-destructive">
        {errorMessage(moments.error)}
      </p>
    )

  // A patch named after the day the stop is dated adds nothing to the date, so only other patches are named.
  const patchName = (stop: HistoryStop) => {
    const variant = overview.data?.variants.find((item) => item.id === stop.patchVariantId)
    const title = variant?.patchTitle || stop.change?.patch?.title
    const code = variant?.patchCode ?? stop.change?.patch?.code
    if (title) return title
    return code && code !== stop.date ? `Patch ${patchCodeText(code)}` : null
  }
  const confirmRemove = async (moment: HeroMoment) => {
    const accepted = await confirmAction({
      title: "Xóa dấu ấn này?",
      description: "Wiki sẽ không còn hiện nó. Ảnh vẫn còn trong Quản lý tệp.",
      confirmLabel: "Xóa",
    })
    if (accepted) {
      setError("")
      remove.mutate(moment)
    }
  }
  return (
    <div className="min-w-0 space-y-3" aria-label="Lịch sử đáng nhớ của tướng">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <p className="type-meta min-w-0 flex-1">Như mục Lịch sử trên Wiki. Ra mắt và làm lại lấy từ patch.</p>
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
      {changes.isError && (
        <p className="type-meta text-warning">Không đọc được thay đổi theo patch, nên chưa hiện ra mắt và làm lại.</p>
      )}
      {stops.length ? (
        // One line down the section, a diamond per stop in its kind's colour; on a wide section the dates move into
        // their own column beside the line, as on the Wiki.
        <ol
          aria-label="Dòng thời gian"
          className="relative grid gap-3 before:pointer-events-none before:absolute before:inset-y-0 before:left-[7px] before:w-0.5 before:bg-[linear-gradient(to_bottom,transparent,var(--aov-line-strong)_24px,var(--aov-line-strong)_calc(100%-24px),transparent)] @min-[720px]:before:left-[103px]"
        >
          {stops.map((stop) => (
            <HistoryStopRow
              key={stop.key}
              stop={stop}
              name={name}
              locale={locale}
              patch={patchName(stop)}
              skinNames={skinNames}
              actions={
                canWrite && stop.moment ? (
                  <MomentActions
                    busy={remove.isPending}
                    onEdit={() => setEditing(stop.moment!)}
                    onRemove={() => confirmRemove(stop.moment!)}
                  />
                ) : null
              }
            />
          ))}
        </ol>
      ) : (
        <p className="type-body text-muted-foreground">Chưa có dấu ấn nào.</p>
      )}
      <MomentSheet
        key={editing === "new" ? "new" : (editing?.id ?? "closed")}
        heroId={heroId}
        moment={editing}
        skins={skinOptions}
        onClose={() => setEditing(null)}
      />
    </div>
  )
}

const CHANGES_PAGE_SIZE = 50
/** Far more pages than any hero's changes fill; a reply whose paging never ends cannot keep the section loading. */
const MAX_CHANGE_PAGES = 20

/** Every page of the hero's patch changes as the Wiki reads them for its market. */
async function loadWikiChanges(heroId: string, locale: string, signal: AbortSignal) {
  const rows: PublicHeroChange[] = []
  for (let page = 0; page < MAX_CHANGE_PAGES; page++) {
    const query = new URLSearchParams({ region: "VN", locale, page: String(page), size: String(CHANGES_PAGE_SIZE) })
    const slice = await backendRequest<{ items?: PublicHeroChange[]; totalElements?: number }>(
      `/heroes/${encodeURIComponent(heroId)}/changes?${query}`,
      { signal },
    )
    const items = slice?.items ?? []
    rows.push(...items)
    // The pages are counted here rather than read back from the reply, and an empty page ends the list.
    if (!items.length || (page + 1) * CHANGES_PAGE_SIZE >= (slice.totalElements ?? 0)) break
  }
  return rows
}

/** A patch named after its day reads as that day; other codes stay as written. */
function patchCodeText(code: string) {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(code)
  return day ? `${day[3]}/${day[2]}/${day[1]}` : code
}

function MomentActions({ busy, onEdit, onRemove }: { busy: boolean; onEdit: () => void; onRemove: () => void }) {
  return (
    <div className="-my-1 -mr-1.5 flex shrink-0 gap-0.5">
      <Button type="button" size="icon-sm" variant="ghost" aria-label="Sửa dấu ấn" title="Sửa" onClick={onEdit}>
        <Pencil aria-hidden className="size-4" />
      </Button>
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        aria-label="Xóa dấu ấn"
        title="Xóa"
        disabled={busy}
        onClick={onRemove}
      >
        <Trash2 aria-hidden className="size-4" />
      </Button>
    </div>
  )
}

/** One stop: its date beside the line on a wide section, its diamond, and a card edged in its kind's colour. */
function HistoryStopRow({
  stop,
  name,
  locale,
  patch,
  skinNames,
  actions,
}: {
  stop: HistoryStop
  name: string
  locale: string
  patch: string | null
  skinNames: ReadonlyMap<string, string>
  actions: ReactNode
}) {
  const date = stop.date
    ? momentDateText({ happenedOn: stop.date, datePrecision: stop.precision })
    : stop.moment
      ? "Chưa rõ ngày"
      : null
  const text = stop.moment ? momentText(stop.moment, locale) : undefined
  const body = stop.moment ? text?.body : stop.change?.summary
  const formerName = stop.moment?.formerName
  return (
    <li
      data-kind={stop.kind}
      data-recorded={!stop.moment || undefined}
      style={{ "--moment-tone": HERO_HISTORY_TONES[stop.kind] } as CSSProperties}
      className="relative grid grid-cols-[16px_minmax(0,1fr)] items-start gap-x-3 @min-[720px]:grid-cols-[84px_16px_minmax(0,1fr)]"
    >
      {date && (
        <time
          dateTime={stop.date ?? undefined}
          className="hidden pt-3 text-right text-sm font-semibold text-foreground/80 tabular-nums @min-[720px]:block"
        >
          {date}
        </time>
      )}
      <span
        aria-hidden
        className={cn(
          "relative z-1 mx-0.5 mt-4 size-3 rotate-45 border-2 border-(--moment-tone) bg-background @min-[720px]:col-start-2 @min-[720px]:row-start-1",
          heroHistoryFilled(stop.kind) && "bg-(--moment-tone)",
        )}
      />
      <article className="grid min-w-0 gap-2 rounded-xl border border-[color-mix(in_srgb,var(--moment-tone)_35%,var(--border))] bg-[linear-gradient(100deg,color-mix(in_srgb,var(--moment-tone)_9%,var(--card)),var(--card)_55%)] px-3 pt-2.5 pb-3 @min-[720px]:col-start-3 @min-[720px]:row-start-1">
        <div className="flex min-w-0 items-start gap-2">
          <p className="type-meta flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1 tabular-nums">
            {date && (
              <time dateTime={stop.date ?? undefined} className="@min-[720px]:hidden">
                {date}
              </time>
            )}
            <span className="text-xs font-semibold tracking-wide text-(--moment-tone) uppercase">
              {HERO_HISTORY_KINDS[stop.kind][0]}
            </span>
            {!stop.moment && <span>Lấy từ patch</span>}
          </p>
          {actions}
        </div>
        {formerName && (
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-semibold">
            <s className="text-muted-foreground decoration-2 decoration-(--moment-tone)/70">{formerName}</s>
            <ArrowRight aria-hidden className="size-3.5 text-(--moment-tone)" />
            <span>{name}</span>
          </p>
        )}
        {text?.title && <h3 className="text-sm leading-5 font-semibold break-words">{text.title}</h3>}
        {body && <p className="type-body whitespace-pre-line text-foreground/80">{body}</p>}
        {!!stop.moment?.images.length && (
          <MomentImages moment={stop.moment} title={text?.title || name} skinNames={skinNames} />
        )}
        {(patch || stop.moment?.sourceUrl) && (
          <p className="type-meta flex flex-wrap items-center gap-x-4 gap-y-1">
            {patch && (
              <span className="inline-flex items-center gap-1">
                <Tag aria-hidden className="size-3.5" /> {patch}
              </span>
            )}
            {stop.moment?.sourceUrl && (
              <a
                href={stop.moment.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                <ExternalLink aria-hidden className="size-3.5" /> Nguồn
              </a>
            )}
          </p>
        )}
      </article>
    </li>
  )
}

/** A moment's pictures in a strip, wide art keeping its shape; each opens large among the others. */
function MomentImages({
  moment,
  title,
  skinNames,
}: {
  moment: HeroMoment
  title: string
  skinNames: ReadonlyMap<string, string>
}) {
  const assets = useQueries({
    queries: moment.images.map((image) => ({ ...heroContentAssetQuery(image.assetId), enabled: !!image.assetId })),
  })
  const captions = moment.images.map((image) => momentImageCaption(image, skinNames))
  const shown = moment.images.flatMap((image, index) => {
    const url = assets[index].data?.currentUrl
    return url ? [{ assetId: image.assetId, path: url, title: captions[index] || title }] : []
  })
  return (
    <ul aria-label="Ảnh" className="flex gap-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none]">
      {moment.images.map((image, index) => {
        const asset = assets[index].data
        const shape = heroHistoryImageShape(asset?.width, asset?.height)
        const at = shown.findIndex((item) => item.assetId === image.assetId)
        return (
          <li
            key={image.assetId}
            data-shape={shape}
            className={cn("grid flex-none content-start gap-1", shape === "wide" ? "w-42" : "w-18")}
          >
            <HeroAsset
              id={image.assetId}
              alt={captions[index] ?? ""}
              className={cn(
                "w-full rounded-lg border bg-muted/30",
                shape === "wide" ? "aspect-video" : shape === "tall" ? "aspect-[3/4]" : "aspect-square",
              )}
              preview
              gallery={at >= 0 ? { images: shown, index: at } : undefined}
            />
            {captions[index] && <span className="type-meta truncate">{captions[index]}</span>}
          </li>
        )
      })}
    </ul>
  )
}

/** Adds or changes one moment; saved at once, without a draft. */
function MomentSheet({
  heroId,
  moment,
  skins,
  onClose,
}: {
  heroId: string
  moment: HeroMoment | "new" | null
  skins: { key: string; name: string }[]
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
              onChange={(event) => {
                const kind = event.target.value as MomentKind
                // Only an old look may stay without a date; another kind asks for one again.
                set({
                  kind,
                  datePrecision:
                    form.datePrecision === "UNKNOWN" && !mayLeaveDateOut(kind) ? "DAY" : form.datePrecision,
                })
              }}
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
                value={form.datePrecision === "UNKNOWN" ? "" : form.happenedOn}
                disabled={busy || form.datePrecision === "UNKNOWN"}
                onChange={(event) => set({ happenedOn: event.target.value })}
              />
            </label>
            <label className="grid gap-1.5">
              <span className="type-label">Biết tới</span>
              <NativeSelect
                value={form.datePrecision}
                disabled={busy}
                onChange={(event) => set({ datePrecision: event.target.value as MomentFormPrecision })}
              >
                {momentPrecisions(form.kind).map(({ key, label }) => (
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
                    <span className="grid min-w-0 flex-1 gap-1.5">
                      {/* A picture of a skin is called by the skin's name on the Wiki, in each reader's language. */}
                      <NativeSelect
                        aria-label="Trang phục trong ảnh"
                        className="w-full"
                        value={image.skinKey}
                        disabled={busy}
                        onChange={(event) =>
                          set({
                            images: form.images.map((item, at) =>
                              at === index ? { ...item, skinKey: event.target.value } : item,
                            ),
                          })
                        }
                      >
                        <option value="">Không phải trang phục</option>
                        {skins.map((skin) => (
                          <option key={skin.key} value={skin.key}>
                            {skin.name}
                          </option>
                        ))}
                        {image.skinKey && !skins.some((skin) => skin.key === image.skinKey) && (
                          <option value={image.skinKey}>{image.skinKey}</option>
                        )}
                      </NativeSelect>
                      <Input
                        aria-label="Chú thích ảnh"
                        maxLength={80}
                        placeholder={
                          image.skinKey ? "Ghi chú sau tên, ví dụ: 2017–2018" : "Chú thích, ví dụ: Biểu tượng chiêu cũ"
                        }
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
                    </span>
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
                        : { ...current, images: [...current.images, { assetId, label: "", skinKey: "" }] },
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
