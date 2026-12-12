import { useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ChevronDown, ImagePlus, Pencil, Trash2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@aov/ui/components/sheet"
import { cn } from "@aov/ui/lib/utils"
import { backendRequest } from "@/app/auth/session"
import { confirmAction } from "@/components/confirm-dialog"
import type { LightboxImage } from "@/components/image-lightbox"
import { errorMessage } from "@/lib/api/errors"
import { useAssetGallery } from "./asset-gallery"
import { AssetPicker } from "./asset-picker"
import { HeroAsset } from "../editing/hero-asset"
import { usePublicationOverview } from "../../api/publication-overview"
import { selectSkillTranslation, skillLabel } from "../../model/skills/hero-skills"
import type { Content } from "@/lib/hero-types"
import { pickTranslation } from "@aov/ui/lib/translation-fallback"
import { publishingKeys } from "@/lib/api/publishing-api"
import { NativeSelect } from "@/components/native-select"
import { Input } from "@aov/ui/components/input"

export type GalleryKind = "HERO_ART" | "SKIN" | "SKILL" | "STICKER" | "STATE" | "OTHER"
export interface GalleryImage {
  assetId: string
  kind: GalleryKind
  roles: string[]
  partKey: string | null
  partName: string | null
  current: boolean
  versions: { revisionId: string; revisionNo: number; state: string; current: boolean; patchVariantId: string | null }[]
  attachment: {
    id: string
    caption: string | null
    untilPatchVariantId: string | null
    sortOrder: number
    version: number
  } | null
}

const KINDS: { key: GalleryKind | "ALL"; label: string }[] = [
  { key: "ALL", label: "Tất cả" },
  { key: "HERO_ART", label: "Ảnh tướng" },
  { key: "SKIN", label: "Trang phục" },
  { key: "SKILL", label: "Kỹ năng" },
  { key: "STICKER", label: "Sticker" },
  { key: "STATE", label: "Trạng thái" },
  { key: "OTHER", label: "Khác" },
]
const KIND_NAMES = Object.fromEntries(KINDS.map(({ key, label }) => [key, label])) as Record<GalleryKind, string>

const ROLE_NAMES: Record<string, string> = {
  HEAD: "Ảnh đại diện",
  PORTRAIT: "Chân dung",
  SPLASH: "Ảnh nền",
  SKIN_ART: "Ảnh trang phục",
  SKIN_HEAD: "Đại diện trang phục",
  SKIN_PORTRAIT: "Chân dung trang phục",
  SKILL_ICON: "Biểu tượng kỹ năng",
  SKILL_STATE: "Biểu tượng trạng thái kỹ năng",
  SKILL_LIBRARY: "Ảnh thư viện kỹ năng",
}

/** The upload type each kind adds, so the picker lists and uploads the right images. */
const UPLOAD_TYPES: Record<GalleryKind, { value: string; label: string }[]> = {
  HERO_ART: [
    { value: "HERO_SPLASH", label: "Ảnh nền" },
    { value: "HERO_PORTRAIT", label: "Chân dung" },
    { value: "HERO_HEAD", label: "Ảnh đại diện" },
  ],
  SKIN: [{ value: "HERO_SKIN_ART", label: "Ảnh trang phục" }],
  SKILL: [{ value: "HERO_SKILL_ICON", label: "Biểu tượng kỹ năng" }],
  STICKER: [{ value: "CHIBI_STICKER", label: "Sticker chibi" }],
  STATE: [
    { value: "HERO_PORTRAIT", label: "Chân dung" },
    { value: "HERO_SKIN_ART", label: "Ảnh trang phục" },
  ],
  OTHER: [{ value: "OTHER", label: "Khác" }],
}

type Period = "all" | "current" | "past"
const PERIODS: { key: Period; label: string }[] = [
  { key: "all", label: "Mọi lúc" },
  { key: "current", label: "Đang dùng" },
  { key: "past", label: "Trước đây" },
]

const role = (image: GalleryImage) => (image.roles.find((value) => value !== "GALLERY") ?? "GALLERY").split(":")[0]
const draftOnly = (image: GalleryImage) =>
  !image.current && image.versions.length > 0 && image.versions.every((version) => version.state === "DRAFT")
const inPeriod = (image: GalleryImage, period: Period) =>
  period === "all" || (period === "current" ? image.current : !image.current && !draftOnly(image))

/** What an image is shaped like: wide art, a tall portrait, or a square icon or sticker. */
function imageShape(image: GalleryImage): "wide" | "tall" | "square" {
  const place = role(image)
  if (place === "SPLASH" || place === "SKIN_ART" || (place === "GALLERY" && image.kind === "SKIN")) return "wide"
  if (place === "PORTRAIT" || place === "SKIN_PORTRAIT" || (place === "GALLERY" && image.kind === "STATE"))
    return "tall"
  return "square"
}

/**
 * Every tile has the same height, so the grid has no holes: wide art spans two columns, the rest one. A portrait is
 * cropped from the top, which keeps the face; an icon or sticker is never cropped, since its round edge would be cut.
 * The preview shows every image whole.
 */
const TILE_CLASS = {
  wide: "col-span-2",
  tall: "[&_img]:object-top",
  square: "[&_img]:object-contain [&_img]:p-1",
} as const

/**
 * How large the preview draws an image. Wide art fills the panel; portraits and square icons stay near their own size,
 * since stretching a small icon across the panel blurs it and pushes the grid out of view. The full image opens on click.
 */
const PREVIEW_SHAPE = {
  wide: { className: "w-full", ratio: 16 / 9 },
  tall: { className: "mx-auto w-full max-w-52", ratio: 3 / 4 },
  square: { className: "mx-auto w-full max-w-40", ratio: 1 },
} as const

/**
 * Whether the gallery has room, as measured, for the chosen image beside the grid. Narrower, the grid fills the width and
 * a tap opens the image in a sheet, so a phone reads the pictures first instead of one large preview and a list.
 */
function useSideBySide(ref: RefObject<HTMLElement | null>) {
  const [room, setRoom] = useState(false)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === "undefined") return
    const measure = () => setRoom(element.getBoundingClientRect().width >= 640)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return room
}

/** Whether a list held to a short height has more below its edge, measured again as its rows or width change. */
function useCutOff(ref: RefObject<HTMLElement | null>, active: boolean, key: string) {
  const [cut, setCut] = useState(false)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element || !active || typeof ResizeObserver === "undefined") return
    const measure = () => setCut(element.scrollHeight > element.clientHeight + 2)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, active, key])
  return cut
}

/**
 * Every image of the hero in one place (ADR-027): those its versions show, the current one first and older ones after,
 * and images attached straight to the hero, such as skill icons from before a rework or stickers. Tabs split them by
 * what they show; the panel beside the grid shows the chosen one large, with where it was used.
 */
export function HeroGallery({
  heroId,
  name,
  locale,
  content,
  canWrite,
  reloadKey,
}: {
  heroId: string
  name: string
  locale: string
  content: Content
  canWrite: boolean
  /** Changes when the open version's images change, so the gallery reads them again. */
  reloadKey: string
}) {
  const gallery = useQuery({
    queryKey: publishingKeys.galleryView(heroId, locale, reloadKey),
    queryFn: () =>
      backendRequest<{ items: GalleryImage[] }>(
        `/admin/heroes/${encodeURIComponent(heroId)}/gallery?locale=${encodeURIComponent(locale)}`,
      ),
  })
  const overview = usePublicationOverview()
  const [kind, setKind] = useState<GalleryKind | "ALL">("ALL")
  const [period, setPeriod] = useState<Period>("all")
  const [chosen, setChosen] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [viewing, setViewing] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const sideBySide = useSideBySide(root)
  const [expanded, setExpanded] = useState(false)
  const grid = useRef<HTMLUListElement>(null)

  const items = useMemo(() => gallery.data?.items ?? [], [gallery.data])
  const patchName = (id: string | null | undefined) => {
    const variant = overview.data?.variants.find((item) => item.id === id)
    return variant ? variant.patchTitle || variant.patchCode : null
  }
  const counts = (key: GalleryKind | "ALL") =>
    items.filter((image) => (key === "ALL" || image.kind === key) && inPeriod(image, period)).length
  const shown = items.filter((image) => (kind === "ALL" || image.kind === kind) && inPeriod(image, period))
  const selected = shown.find((image) => image.assetId === chosen) ?? shown[0]
  // The large view steps through the images the grid shows now, in the same order, so the filter carries over.
  const largeView = useAssetGallery(shown.map((image) => ({ id: image.assetId, title: imageTitle(image, name) })))
  // Measured only while folded: open, the list has no edge, and the button stays to fold it again.
  const cutOff = useCutOff(grid, !expanded, `${kind}:${period}:${shown.length}:${sideBySide}`)
  const filterBy = (next: () => void) => {
    next()
    setExpanded(false)
  }

  if (gallery.isPending) return <p className="type-meta">Đang tải thư viện ảnh…</p>
  if (gallery.isError)
    return (
      <p role="alert" className="type-body text-destructive">
        {errorMessage(gallery.error)}
      </p>
    )

  return (
    <div ref={root} className="min-w-0 space-y-3" aria-label="Thư viện ảnh của tướng">
      {/* One row whatever the width: the kinds scroll sideways, the period and the add button stay at the end. */}
      <div className="flex min-w-0 items-center gap-2">
        <div
          role="tablist"
          aria-label="Loại ảnh"
          className={cn(
            "-my-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-1 pr-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            // The right edge fades on a phone, so a kind cut off there reads as more to swipe to.
            !sideBySide && "mask-r-from-80%",
          )}
        >
          {KINDS.filter(({ key }) => key === "ALL" || counts(key) > 0 || kind === key).map(({ key, label }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={kind === key}
              onClick={() => filterBy(() => setKind(key))}
              className={cn(
                "type-body inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 whitespace-nowrap transition-colors",
                kind === key ? "border-primary bg-primary/10 text-foreground" : "hover:bg-muted/60",
              )}
            >
              {label}
              <span className="type-meta tabular-nums">{counts(key)}</span>
            </button>
          ))}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <NativeSelect
            aria-label="Thời điểm"
            className="h-8 w-auto"
            value={period}
            onChange={(event) => filterBy(() => setPeriod(event.target.value as Period))}
          >
            {PERIODS.map(({ key, label }) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </NativeSelect>
          {canWrite && (
            <Button
              type="button"
              size={sideBySide ? "sm" : "icon-sm"}
              variant="outline"
              aria-label="Thêm ảnh"
              title="Thêm ảnh"
              onClick={() => setAdding(true)}
            >
              <ImagePlus aria-hidden className="size-4" />
              {sideBySide && "Thêm ảnh"}
            </Button>
          )}
        </div>
      </div>

      {shown.length ? (
        <div className={cn("grid min-w-0 gap-4", sideBySide && "grid-cols-[minmax(0,1fr)_minmax(15rem,19rem)]")}>
          {selected && sideBySide && (
            <GalleryDetail
              key={selected.assetId}
              heroId={heroId}
              image={selected}
              gallery={largeView(shown.indexOf(selected))}
              name={name}
              patchName={patchName}
              canWrite={canWrite}
              content={content}
              locale={locale}
            />
          )}
          {/* Folded, the grid shows its first rows and the top of the next, fading out, so a hero with many images does
              not stretch the page and the cut row tells there is more; the chevron below opens the rest in place. No
              scroll inside a scroll, which is hard to move with a thumb. */}
          <div className={cn("min-w-0", sideBySide && "order-first")}>
            <ul
              ref={grid}
              id="hero-gallery-grid"
              aria-label="Ảnh"
              className={cn(
                "grid min-w-0 grid-flow-row-dense content-start gap-2 p-0.5",
                sideBySide
                  ? "auto-rows-[7rem] grid-cols-[repeat(auto-fill,minmax(6rem,1fr))]"
                  : "auto-rows-[6rem] grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))]",
                !expanded && (sideBySide ? "max-h-[19rem] overflow-hidden" : "max-h-[16.5rem] overflow-hidden"),
                !expanded && cutOff && "mask-b-from-55%",
              )}
            >
              {shown.map((image) => (
                <li key={image.assetId} className={TILE_CLASS[imageShape(image)]}>
                  <button
                    type="button"
                    aria-pressed={sideBySide ? selected?.assetId === image.assetId : undefined}
                    aria-label={`Xem ${imageTitle(image, name)}`}
                    onClick={() => {
                      setChosen(image.assetId)
                      if (!sideBySide) setViewing(true)
                    }}
                    className={cn(
                      "relative block size-full overflow-hidden rounded-lg border bg-muted/30 focus-visible:outline-2 focus-visible:outline-ring",
                      sideBySide && selected?.assetId === image.assetId && "ring-2 ring-primary",
                    )}
                  >
                    <HeroAsset id={image.assetId} alt="" className="size-full rounded-none" />
                    <TileBadge image={image} patchName={patchName} />
                  </button>
                </li>
              ))}
            </ul>
            {(cutOff || expanded) && (
              <div className={cn("relative flex justify-center", !expanded && "-mt-5")}>
                <button
                  type="button"
                  aria-controls="hero-gallery-grid"
                  aria-expanded={expanded}
                  onClick={() => {
                    // Folding again brings the top of the grid back into view, so the reader is not left below it.
                    if (expanded) grid.current?.scrollIntoView({ block: "nearest" })
                    setExpanded(!expanded)
                  }}
                  className="type-meta inline-flex min-h-8 items-center gap-1 rounded-full border bg-background px-3 text-foreground shadow-sm transition-colors hover:bg-muted"
                >
                  {expanded ? "Thu gọn" : `Xem tất cả ${shown.length} ảnh`}
                  <ChevronDown aria-hidden className={cn("size-4 transition-transform", expanded && "rotate-180")} />
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <p className="type-meta rounded-lg border border-dashed p-4">
          {items.length ? "Không có ảnh nào khớp bộ lọc." : "Tướng chưa có ảnh nào."}
        </p>
      )}

      {!sideBySide && (
        <Sheet open={viewing && !!selected} onOpenChange={setViewing}>
          <SheetContent side="right" fitContent className="w-full gap-0 overflow-y-auto sm:max-w-md">
            <SheetHeader className="sr-only">
              <SheetTitle>{selected ? imageTitle(selected, name) : "Ảnh"}</SheetTitle>
              <SheetDescription>Ảnh trong thư viện của tướng và những bản dữ liệu dùng nó.</SheetDescription>
            </SheetHeader>
            {selected && (
              <GalleryDetail
                key={selected.assetId}
                bare
                heroId={heroId}
                image={selected}
                gallery={largeView(shown.indexOf(selected))}
                name={name}
                patchName={patchName}
                canWrite={canWrite}
                content={content}
                locale={locale}
              />
            )}
          </SheetContent>
        </Sheet>
      )}

      {canWrite && (
        <AddToGallery
          open={adding}
          onOpenChange={setAdding}
          heroId={heroId}
          content={content}
          locale={locale}
          onAdded={(assetId) => {
            setKind("ALL")
            setPeriod("all")
            setChosen(assetId)
          }}
        />
      )}
    </div>
  )
}

/** A short word on the picture when it is not what readers see today. */
function TileBadge({ image, patchName }: { image: GalleryImage; patchName: (id: string | null) => string | null }) {
  const until = image.attachment?.untilPatchVariantId
  const label = image.current
    ? null
    : draftOnly(image)
      ? "Bản nháp"
      : until
        ? `Trước ${patchName(until) ?? "patch"}`
        : image.versions.length
          ? "Ảnh cũ"
          : null
  if (!label) return null
  // A dark strip over the artwork, so the word reads on any picture.
  return (
    <span className="type-meta absolute inset-x-0 bottom-0 truncate bg-black/65 px-1.5 py-0.5 text-left text-white">
      {label}
    </span>
  )
}

/** Whose image it is (the caption, skin or skill, else the hero) and what kind of picture it is, as two parts. */
function imageParts(image: GalleryImage, name: string) {
  const place = role(image)
  const what = place === "GALLERY" ? KIND_NAMES[image.kind] : (ROLE_NAMES[place] ?? place)
  return { who: image.attachment?.caption ?? image.partName ?? name, what }
}

function imageTitle(image: GalleryImage, name: string) {
  if (image.attachment?.caption) return image.attachment.caption
  const { who, what } = imageParts(image, name)
  return `${who}: ${what}`
}

/** Where the image stands for readers, in plain words, with a color: shown now, waiting in a draft, or from before. */
function imageStatus(image: GalleryImage, patchName: (id: string | null) => string | null) {
  const until = image.attachment?.untilPatchVariantId
  if (image.current) return { text: "Đang hiện trên Wiki", tone: "text-[var(--aov-success)]" }
  if (draftOnly(image)) return { text: "Chưa lên Wiki: chỉ có trong bản nháp", tone: "text-[var(--aov-warning)]" }
  if (until) return { text: `Ảnh cũ, dùng trước ${patchName(until) ?? "bản cập nhật đã chọn"}`, tone: "" }
  if (image.versions.length) return { text: "Ảnh cũ, bản đang hiện trên Wiki không còn dùng", tone: "" }
  return { text: "Gắn thêm vào thư viện của tướng", tone: "" }
}

/** One hero data version that uses the image, in words a reader can follow. */
function versionState(version: GalleryImage["versions"][number]) {
  if (version.state === "DRAFT") return "Bản nháp"
  return version.current ? "Đang hiện" : "Bản cũ"
}

/** The chosen image large, what it is, which versions used it, and for an attached one, how to change it. */
function GalleryDetail({
  bare = false,
  heroId,
  image,
  gallery,
  name,
  patchName,
  canWrite,
  content,
  locale,
}: {
  /** Drawn inside a sheet, which already frames it. */
  bare?: boolean
  heroId: string
  image: GalleryImage
  /** The images the large view steps through, opened at this one. */
  gallery: { images: LightboxImage[]; index: number } | undefined
  name: string
  patchName: (id: string | null) => string | null
  canWrite: boolean
  content: Content
  locale: string
}) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState("")
  const attachment = image.attachment
  const remove = useMutation({
    mutationFn: () =>
      backendRequest(`/admin/heroes/${heroId}/gallery/${attachment!.id}?expectedVersion=${attachment!.version}`, {
        method: "DELETE",
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: publishingKeys.gallery(heroId) }),
    onError: (failure) => setError(errorMessage(failure)),
    meta: { silent: true },
  })
  const { who, what } = imageParts(image, name)
  const status = imageStatus(image, patchName)

  return (
    <aside
      aria-label="Ảnh đang xem"
      className={cn("min-w-0 space-y-3", bare ? "px-4 pt-2 pb-6" : "self-start rounded-xl border p-3")}
    >
      <HeroAsset
        id={image.assetId}
        alt={imageTitle(image, name)}
        className={PREVIEW_SHAPE[imageShape(image)].className}
        naturalAspectRatio={PREVIEW_SHAPE[imageShape(image)].ratio}
        preview
        gallery={gallery}
      />
      <div className="space-y-1">
        <p className="type-section-title break-words">{who}</p>
        <p className="type-meta">{what}</p>
        <p className={cn("type-body", status.tone)}>{status.text}</p>
      </div>
      {image.versions.length > 0 && (
        <div className="space-y-1.5">
          <p className="type-label text-muted-foreground">Có trong bản dữ liệu tướng</p>
          {/* One line per version: its number, its state, and the patch it belongs to. */}
          <ul className="divide-y rounded-lg border">
            {image.versions.map((version) => (
              <li key={version.revisionId} className="flex min-w-0 items-baseline gap-2 px-2.5 py-1.5">
                <span className="type-label shrink-0 tabular-nums">#{version.revisionNo}</span>
                <span
                  className={cn(
                    "type-body shrink-0",
                    version.state === "DRAFT" && "text-(--aov-warning)",
                    version.current && "text-(--aov-success)",
                  )}
                >
                  {versionState(version)}
                </span>
                {patchName(version.patchVariantId) && (
                  <span className="type-meta ml-auto min-w-0 truncate text-right">
                    {patchName(version.patchVariantId)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {attachment && !editing && canWrite && (
        <div className="flex flex-wrap gap-1">
          <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(true)}>
            <Pencil aria-hidden className="size-4" /> Sửa mô tả
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={remove.isPending}
            onClick={async () => {
              const accepted = await confirmAction({
                title: "Bỏ ảnh khỏi thư viện của tướng?",
                description: "Ảnh vẫn còn trong Quản lý tệp; chỉ bỏ liên kết với tướng này.",
                confirmLabel: "Bỏ khỏi thư viện",
              })
              if (accepted) remove.mutate()
            }}
          >
            <Trash2 aria-hidden className="size-4" /> Bỏ khỏi thư viện
          </Button>
        </div>
      )}
      {attachment && editing && (
        <AttachmentForm
          heroId={heroId}
          content={content}
          locale={locale}
          initial={{
            kind: image.kind,
            caption: attachment.caption ?? "",
            partKey: image.partKey ?? "",
            untilPatchVariantId: attachment.untilPatchVariantId ?? "",
          }}
          submitLabel="Lưu"
          onCancel={() => setEditing(false)}
          onSubmit={async (value) => {
            await backendRequest(`/admin/heroes/${heroId}/gallery/${attachment.id}`, {
              method: "PUT",
              body: JSON.stringify({ expectedVersion: attachment.version, ...value }),
            })
            await queryClient.invalidateQueries({ queryKey: publishingKeys.gallery(heroId) })
            setEditing(false)
          }}
        />
      )}
      {error && (
        <p role="alert" className="type-body text-destructive">
          {error}
        </p>
      )}
    </aside>
  )
}

type AttachmentValue = { kind: GalleryKind; caption: string; partKey: string; untilPatchVariantId: string }

/**
 * What an attached image is: its kind, a caption, the skill or skin it shows, and the patch it belongs before. A state
 * (ADR-056) is one picture of a look that goes through states, such as a male and a female body: its caption is the
 * state's name, it belongs to the hero's own look or to one skin, and Wiki list cards show the states of a look in turn,
 * in gallery order, once it has two.
 */
function AttachmentForm({
  content,
  locale,
  initial,
  lockedKind = false,
  submitLabel,
  onCancel,
  onSubmit,
  children,
}: {
  heroId: string
  content: Content
  locale: string
  initial: AttachmentValue
  lockedKind?: boolean
  submitLabel: string
  onCancel: () => void
  onSubmit: (value: {
    kind: GalleryKind
    caption: string | null
    partKey: string | null
    untilPatchVariantId: string | null
  }) => Promise<void>
  children?: (kind: GalleryKind) => ReactNode
}) {
  const [value, setValue] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const overview = usePublicationOverview()
  const variants = [...(overview.data?.variants ?? [])].sort((a, b) => b.rulesetOrdinal - a.rulesetOrdinal)
  const parts =
    value.kind === "SKILL"
      ? (content.SKILLS?.skills ?? []).map((skill) => ({
          key: skill.skillKey,
          label: [skillLabel(skill), selectSkillTranslation(skill, locale)?.name].filter(Boolean).join(": "),
        }))
      : value.kind === "SKIN" || value.kind === "STATE"
        ? (content.SKINS?.skins ?? []).map((skin) => ({
            key: skin.skinKey,
            label: pickTranslation(skin.translations, locale)?.name ?? skin.skinKey,
          }))
        : []
  const state = value.kind === "STATE"

  return (
    <form
      className="grid gap-3"
      onSubmit={async (event) => {
        event.preventDefault()
        setBusy(true)
        setError("")
        try {
          await onSubmit({
            kind: value.kind,
            caption: value.caption.trim() || null,
            partKey: value.partKey || null,
            untilPatchVariantId: state ? null : value.untilPatchVariantId || null,
          })
        } catch (failure) {
          setError(errorMessage(failure))
        } finally {
          setBusy(false)
        }
      }}
    >
      <label className="grid gap-1.5">
        <span className="type-label">Loại</span>
        <NativeSelect
          className="w-full"
          value={value.kind}
          disabled={busy || lockedKind}
          onChange={(event) => setValue({ ...value, kind: event.target.value as GalleryKind, partKey: "" })}
        >
          {KINDS.filter(({ key }) => key !== "ALL").map(({ key, label }) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </label>
      {children?.(value.kind)}
      <label className="grid gap-1.5">
        <span className="type-label">{state ? "Tên trạng thái" : "Mô tả ngắn"}</span>
        <Input
          maxLength={state ? 40 : 500}
          required={state}
          placeholder={state ? "Ví dụ: Nam, Nữ" : "Ví dụ: Biểu tượng Chiêu 1 trước khi làm lại"}
          value={value.caption}
          disabled={busy}
          onChange={(event) => setValue({ ...value, caption: event.target.value })}
        />
      </label>
      {state && (
        <p className="type-meta text-muted-foreground">
          Thẻ trong danh sách của Wiki hiện lần lượt các trạng thái theo thứ tự trong thư viện, khi có từ 2 ảnh trở lên.
          Ảnh chân dung nên cùng khung với thẻ (3:4) và mặt nhân vật ở cùng chỗ.
        </p>
      )}
      {parts.length > 0 && (
        <label className="grid gap-1.5">
          <span className="type-label">{value.kind === "SKILL" ? "Kỹ năng" : "Trang phục"}</span>
          <NativeSelect
            className="w-full"
            value={value.partKey}
            disabled={busy}
            onChange={(event) => setValue({ ...value, partKey: event.target.value })}
          >
            <option value="">{state ? "Ảnh của tướng" : "Không gắn"}</option>
            {parts.map((part) => (
              <option key={part.key} value={part.key}>
                {part.label}
              </option>
            ))}
          </NativeSelect>
        </label>
      )}
      <label className="grid gap-1.5" hidden={state}>
        <span className="type-label">Dùng trước patch</span>
        <NativeSelect
          className="w-full"
          value={value.untilPatchVariantId}
          disabled={busy}
          onChange={(event) => setValue({ ...value, untilPatchVariantId: event.target.value })}
        >
          <option value="">Không rõ / không áp dụng</option>
          {variants.map((variant) => (
            <option key={variant.id} value={variant.id}>
              {variant.patchTitle || variant.patchCode}
            </option>
          ))}
        </NativeSelect>
      </label>
      {error && (
        <p role="alert" className="type-body text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? "Đang lưu…" : submitLabel}
        </Button>
      </div>
    </form>
  )
}

/** Attaches an image from the library, or a new upload, straight to the hero; no draft is needed. */
function AddToGallery({
  open,
  onOpenChange,
  heroId,
  content,
  locale,
  onAdded,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  heroId: string
  content: Content
  locale: string
  onAdded: (assetId: string) => void
}) {
  const queryClient = useQueryClient()
  const [assetId, setAssetId] = useState<string | null>(null)
  const [uploadType, setUploadType] = useState<Record<GalleryKind, string>>({
    HERO_ART: "HERO_SPLASH",
    SKIN: "HERO_SKIN_ART",
    SKILL: "HERO_SKILL_ICON",
    STICKER: "CHIBI_STICKER",
    STATE: "HERO_PORTRAIT",
    OTHER: "OTHER",
  })
  const [missing, setMissing] = useState(false)

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (!next) {
          setAssetId(null)
          setMissing(false)
        }
      }}
    >
      <SheetContent side="right" className="w-[min(480px,94vw)] sm:max-w-none">
        <SheetHeader>
          <SheetTitle>Thêm ảnh vào thư viện của tướng</SheetTitle>
          <SheetDescription>Có hiệu lực ngay, không cần tạo bản nháp hay xuất bản lại tướng.</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
          <AttachmentForm
            heroId={heroId}
            content={content}
            locale={locale}
            initial={{ kind: "SKILL", caption: "", partKey: "", untilPatchVariantId: "" }}
            submitLabel="Thêm vào thư viện"
            onCancel={() => onOpenChange(false)}
            onSubmit={async (value) => {
              if (!assetId) {
                setMissing(true)
                return
              }
              await backendRequest(`/admin/heroes/${heroId}/gallery`, {
                method: "POST",
                body: JSON.stringify({ assetId, ...value }),
              })
              await queryClient.invalidateQueries({ queryKey: publishingKeys.gallery(heroId) })
              onAdded(assetId)
              onOpenChange(false)
              setAssetId(null)
            }}
          >
            {(kind) => (
              <div className="grid gap-2">
                {UPLOAD_TYPES[kind].length > 1 && (
                  <label className="grid gap-1.5">
                    <span className="type-label">Loại ảnh trong kho</span>
                    <NativeSelect
                      className="w-full"
                      value={uploadType[kind]}
                      onChange={(event) => {
                        setUploadType({ ...uploadType, [kind]: event.target.value })
                        setAssetId(null)
                      }}
                    >
                      {UPLOAD_TYPES[kind].map((type) => (
                        <option key={type.value} value={type.value}>
                          {type.label}
                        </option>
                      ))}
                    </NativeSelect>
                  </label>
                )}
                <span className="type-label">Ảnh</span>
                <AssetPicker
                  key={uploadType[kind]}
                  semanticType={uploadType[kind]}
                  value={assetId}
                  onChange={(id) => {
                    setAssetId(id)
                    setMissing(false)
                  }}
                />
                {missing && (
                  <p role="alert" className="type-body text-destructive">
                    Chọn hoặc tải một ảnh trước.
                  </p>
                )}
              </div>
            )}
          </AttachmentForm>
        </div>
      </SheetContent>
    </Sheet>
  )
}
