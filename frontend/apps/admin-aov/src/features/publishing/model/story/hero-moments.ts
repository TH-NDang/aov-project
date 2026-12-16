import { mergeHeroHistory, recordedHistoryKind, type HeroHistoryKind } from "@aov/ui/lib/hero-history"
import { visibleSkins } from "../skins/hero-skins"

/** A hero's memorable moments as Admin edits them (ADR-044); releases and reworks come from the patch changes. */
export type MomentKind = Exclude<HeroHistoryKind, "REWORK">
export type MomentPrecision = "DAY" | "MONTH" | "YEAR"
/** How well the form knows the date: an old look may also be kept without it ("UNKNOWN"). */
export type MomentFormPrecision = MomentPrecision | "UNKNOWN"

export interface MomentText {
  locale: string
  title: string
  body: string
}

export interface HeroMoment {
  id: string
  kind: MomentKind
  /** Absent only for an old look whose day of change no source gives. */
  happenedOn: string | null
  datePrecision: MomentPrecision | null
  patchVariantId: string | null
  formerName: string | null
  sourceUrl: string | null
  texts: MomentText[]
  /** `skinKey` is the hero's skin a picture shows: the Wiki calls the picture by that skin's name, the label beside it. */
  images: { assetId: string; label: string | null; skinKey?: string | null }[]
  sortOrder: number
  version: number
  updatedAt: string
}

export const MOMENT_KINDS: { key: MomentKind; label: string; hint: string }[] = [
  { key: "REPLACED", label: "Thay tướng cũ", hint: "Tướng này thế chỗ một tướng đã bị gỡ, như Kaine thay Batman." },
  { key: "RENAMED", label: "Đổi tên", hint: "Cùng tướng, chỉ đổi tên." },
  { key: "NEW_LOOK", label: "Ảnh cũ", hint: "Ảnh mặc định hay trang phục trước đây của tướng; thêm ảnh bên dưới." },
  { key: "MOMENT", label: "Dấu ấn", hint: "Một chuyện đáng nhớ khác của tướng." },
  { key: "RELEASE", label: "Ra mắt", hint: "Chỉ khi patch ra mắt chưa được ghi trong thay đổi theo patch." },
]

export const MOMENT_PRECISIONS: { key: MomentPrecision; label: string }[] = [
  { key: "DAY", label: "Ngày" },
  { key: "MONTH", label: "Tháng" },
  { key: "YEAR", label: "Năm" },
]

/** Only an old look may be kept without its date: sources often keep the old art but not the day it was redrawn. */
export const mayLeaveDateOut = (kind: MomentKind) => kind === "NEW_LOOK"

/** The precisions the form offers for a kind. */
export function momentPrecisions(kind: MomentKind): { key: MomentFormPrecision; label: string }[] {
  return mayLeaveDateOut(kind) ? [...MOMENT_PRECISIONS, { key: "UNKNOWN", label: "Chưa rõ" }] : MOMENT_PRECISIONS
}

/** The languages the form writes; any other language an entry already has is kept as it is. */
export const MOMENT_LOCALES = [
  { locale: "vi-VN", label: "Tiếng Việt" },
  { locale: "en-US", label: "English" },
] as const

export const MAX_MOMENT_IMAGES = 8

export const namesFormer = (kind: MomentKind) => kind === "REPLACED" || kind === "RENAMED"

export interface MomentForm {
  kind: MomentKind
  happenedOn: string
  datePrecision: MomentFormPrecision
  patchVariantId: string
  formerName: string
  sourceUrl: string
  texts: Record<string, { title: string; body: string }>
  /** `skinKey` is empty when the picture names no skin. */
  images: { assetId: string; label: string; skinKey: string }[]
}

export function momentForm(moment?: HeroMoment): MomentForm {
  return {
    kind: moment?.kind ?? "MOMENT",
    happenedOn: moment?.happenedOn ?? "",
    datePrecision: moment ? (moment.datePrecision ?? "UNKNOWN") : "DAY",
    patchVariantId: moment?.patchVariantId ?? "",
    formerName: moment?.formerName ?? "",
    sourceUrl: moment?.sourceUrl ?? "",
    texts: Object.fromEntries(
      (moment?.texts ?? []).map((text) => [text.locale, { title: text.title, body: text.body }]),
    ),
    images: (moment?.images ?? []).map((image) => ({
      assetId: image.assetId,
      label: image.label ?? "",
      skinKey: image.skinKey ?? "",
    })),
  }
}

/** What is missing before the form can be saved, in the words shown under it; empty when it is ready. */
export function momentProblem(form: MomentForm) {
  if (form.datePrecision === "UNKNOWN") {
    if (!mayLeaveDateOut(form.kind)) return "Chỉ ngoại hình cũ mới được để chưa rõ ngày."
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(form.happenedOn))
    return "Chọn ngày (hoặc một ngày bất kỳ trong tháng, năm đó)."
  if (namesFormer(form.kind) && !form.formerName.trim()) return "Nhập tên cũ."
  if (!Object.values(form.texts).some((text) => text.title.trim())) return "Nhập tiêu đề ít nhất một ngôn ngữ."
  const untitled = Object.entries(form.texts).find(([, text]) => !text.title.trim() && text.body.trim())
  if (untitled) return `Phần ${untitled[0]} có nội dung nhưng chưa có tiêu đề.`
  if (form.sourceUrl.trim() && !/^https?:\/\/\S+$/.test(form.sourceUrl.trim())) return "Nguồn phải là liên kết http(s)."
  return ""
}

/** The request body; a language with no title is left out, and the former name only goes with a kind that has one. */
export function momentPayload(form: MomentForm, expectedVersion?: number) {
  return {
    ...(expectedVersion === undefined ? {} : { expectedVersion }),
    kind: form.kind,
    happenedOn: form.datePrecision === "UNKNOWN" ? null : form.happenedOn,
    datePrecision: form.datePrecision === "UNKNOWN" ? null : form.datePrecision,
    patchVariantId: form.patchVariantId || null,
    formerName: namesFormer(form.kind) ? form.formerName.trim() : null,
    sourceUrl: form.sourceUrl.trim() || null,
    texts: Object.entries(form.texts)
      .filter(([, text]) => text.title.trim())
      .map(([locale, text]) => ({ locale, title: text.title.trim(), body: text.body.trim() })),
    images: form.images.map((image) => ({
      assetId: image.assetId,
      label: image.label.trim() || null,
      skinKey: image.skinKey || null,
    })),
  }
}

interface MomentSkin {
  skinKey: string
  displayOrder: number
  translations: { locale: string; name: string }[]
}

/**
 * The skins a picture of a moment can name, in the hero's order: each by its Vietnamese name, and the hero's own
 * appearance (`<hero>-mac-dinh-1`) as the default, since an old default art is the commonest old look.
 */
export function momentSkinOptions(skins: readonly MomentSkin[]): { key: string; name: string }[] {
  const real = new Set(visibleSkins(skins).map((skin) => skin.skinKey))
  return [...skins]
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((skin) => ({
      key: skin.skinKey,
      name: real.has(skin.skinKey)
        ? (skin.translations.find((text) => text.locale === "vi-VN") ?? skin.translations[0])?.name || skin.skinKey
        : "Mặc định",
    }))
}

/** What a picture is called: the skin it names with its label after it, or its label alone, as the Wiki shows it. */
export function momentImageCaption(
  image: { label: string | null; skinKey?: string | null },
  skinNames: ReadonlyMap<string, string>,
) {
  const label = image.label?.trim() || null
  const name = image.skinKey ? skinNames.get(image.skinKey) : undefined
  if (!name) return label
  return label ? `${name} · ${label}` : name
}

/** The moment's date as precise as the editor knows it: 19/07/2023, 07/2023 or 2023; null when it has none. */
export function momentDateText(moment: Pick<HeroMoment, "happenedOn" | "datePrecision">) {
  if (!moment.happenedOn) return null
  const [year, month, day] = moment.happenedOn.split("-")
  if (moment.datePrecision === "YEAR") return year
  if (moment.datePrecision === "MONTH") return `${month}/${year}`
  return `${day}/${month}/${year}`
}

/** The moment's text in the language being read, else Vietnamese, else whichever it has. */
export function momentText(moment: Pick<HeroMoment, "texts">, locale: string): MomentText | undefined {
  return (
    moment.texts.find((item) => item.locale === locale) ??
    moment.texts.find((item) => item.locale === "vi-VN") ??
    moment.texts[0]
  )
}

/** The moment's title in the language being read, else Vietnamese, else whichever it has. */
export function momentTitle(moment: Pick<HeroMoment, "texts">, locale: string) {
  return momentText(moment, locale)?.title ?? ""
}

/** A hero's patch change as the Wiki reads it; its releases and reworks are stops on the timeline too. */
export interface PublicHeroChange {
  id: string
  patchVariantId: string
  introducesHero?: boolean
  overallKind?: string | null
  summary?: string | null
  changes?: { changeKind?: string | null }[]
  patch?: { id: string; code: string; title?: string | null }
}

/** One stop on the hero's timeline: a moment an editor wrote, or a release or rework read from the patch changes. */
export interface HistoryStop {
  key: string
  kind: HeroHistoryKind
  /** yyyy-mm-dd, or null when the patch has no known day or an old look was kept without its date. */
  date: string | null
  precision: MomentPrecision | null
  patchVariantId: string | null
  moment?: HeroMoment
  change?: PublicHeroChange
}

/**
 * The timeline the Wiki's History section shows, oldest first: the recorded releases and reworks, dated by `patchDay`,
 * and the editors' moments, which take the place of a recorded stop they tell with more (ADR-044).
 */
export function heroHistoryStops(
  moments: readonly HeroMoment[],
  changes: readonly PublicHeroChange[],
  patchDay: (change: PublicHeroChange) => string | null,
) {
  const recorded = changes.flatMap((change): HistoryStop[] => {
    // A row with no words and no lines is not shown on the Wiki, so it makes no stop either.
    const kind = (change.summary || change.changes?.length) && recordedHistoryKind(change)
    if (!kind) return []
    const date = patchDay(change)
    return [{ key: change.id, kind, date, precision: "DAY", patchVariantId: change.patchVariantId, change }]
  })
  const written = moments.map((moment): HistoryStop => ({
    key: moment.id,
    kind: moment.kind,
    date: moment.happenedOn,
    precision: moment.datePrecision,
    patchVariantId: moment.patchVariantId,
    moment,
  }))
  return mergeHeroHistory(recorded, written)
}

/**
 * The day a patch reached a market, as the Wiki dates the stops it reads from patch changes: that market's release,
 * else the day the patch is named after; null when neither is known.
 */
export function marketPatchDay(
  overview:
    | {
        markets: { id: string; code: string }[]
        releases: (Parameters<typeof patchFirstDay>[0][number] & { regionId: string })[]
        variants: { id: string; patchCode: string }[]
      }
    | undefined,
  market: string,
) {
  const regionId = overview?.markets.find((item) => item.code === market)?.id
  const local = (overview?.releases ?? []).filter((release) => release.regionId === regionId)
  return (change: Pick<PublicHeroChange, "patchVariantId" | "patch">) => {
    const variant = {
      id: change.patchVariantId,
      patchCode:
        overview?.variants.find((item) => item.id === change.patchVariantId)?.patchCode ?? change.patch?.code ?? "",
    }
    return patchFirstDay(local, variant) || null
  }
}

/** The first day a patch came out in any market, or the day a patch is named after; empty when neither is known. */
export function patchFirstDay(
  releases: { variantId: string; status: string; effectiveOn: string | null; effectiveAt: string | null }[],
  variant: { id: string; patchCode: string },
) {
  const days = releases
    .filter((release) => release.variantId === variant.id && release.status !== "CANCELLED")
    .flatMap((release) => {
      const day = release.effectiveOn ?? release.effectiveAt?.slice(0, 10)
      return day ? [day] : []
    })
    .sort()
  return days[0] ?? (/^\d{4}-\d{2}-\d{2}$/.test(variant.patchCode) ? variant.patchCode : "")
}
