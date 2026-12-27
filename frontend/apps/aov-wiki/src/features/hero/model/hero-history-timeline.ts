import {
  HERO_HISTORY_KINDS,
  heroHistoryImageShape,
  mergeHeroHistory,
  recordedHistoryKind,
  type HeroHistoryKind,
} from "@aov/ui/lib/hero-history"
import type { WikiPatch } from "../../../context/wiki-context"
import { patchDay } from "../../../lib/history-days.ts"
import type { HeroHistoryEntry, HeroMedia } from "../../../lib/hero-api"
import type { Release } from "../../../lib/skin-release"
import type { PatchChangeRow } from "../../../lib/updates-api"

export type MomentKind = HeroHistoryKind

/** One stop on the hero's timeline, from the recorded patch changes or from an editor. */
export interface Moment {
  key: string
  kind: MomentKind
  /** yyyy-mm-dd, or null when the patch has no known day or an old look was kept without its date. */
  date: string | null
  precision: HeroHistoryEntry["datePrecision"]
  title: string
  body?: string
  formerName?: string
  images: { label?: string | null; skinKey?: string | null; asset: HeroMedia }[]
  patchVariantId?: string
  patch?: WikiPatch
  sourceUrl?: string
}

export const KIND_WORDS = HERO_HISTORY_KINDS

/** A moment's heading, or none when it only repeats the kind's name beside it, as the imported old art moments do. */
export function momentHeading(title: string, kind: MomentKind): string | null {
  const heading = title.trim()
  const same = (words: string) => words.localeCompare(heading, undefined, { sensitivity: "base" }) === 0
  return heading && !KIND_WORDS[kind].some(same) ? heading : null
}

/** Further apart than this, the recorded release and the patch that names it are two events, not one told twice. */
const SAME_RELEASE_DAYS = 92

const daysApart = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000

/**
 * The release from the patch changes, dated by the recorded release of the market where there is one (the day a patch
 * came out can be another market's), or a release stop of its own where no patch change tells it (ADR-053).
 * A hero that came out years before the patch naming its release (renamed and remade there, like Kaine from Batman)
 * keeps that patch to the editors' moment of it: the release stop leaves the patch and its words behind.
 */
function withRelease(recorded: Moment[], release: Release | null | undefined): Moment[] {
  if (!release) return recorded
  const dated = { date: release.releasedOn, precision: release.datePrecision }
  const index = recorded.findIndex((moment) => moment.kind === "RELEASE")
  if (index < 0)
    return [
      ...recorded,
      { key: "release", kind: "RELEASE", ...dated, title: "", images: [], sourceUrl: release.sourceUrl ?? undefined },
    ]
  return recorded.map((moment, at) => {
    if (at !== index) return moment
    if (moment.date && daysApart(moment.date, release.releasedOn) > SAME_RELEASE_DAYS)
      return {
        key: "release",
        kind: "RELEASE",
        ...dated,
        title: "",
        images: [],
        sourceUrl: release.sourceUrl ?? undefined,
      }
    return { ...moment, ...dated, sourceUrl: moment.sourceUrl ?? release.sourceUrl ?? undefined }
  })
}

/**
 * Releases and reworks come from the recorded patch changes, the release dated by the market's recorded release; the
 * editors' moments add the hero it replaced, a former name, an old look and other moments (the shared rule decides
 * which recorded stop an editor's moment replaces).
 */
export function heroTimeline(
  rows: PatchChangeRow[],
  entries: HeroHistoryEntry[],
  patches: WikiPatch[],
  release?: Release | null,
) {
  const patchOf = (id: string | null | undefined) => (id ? patches.find((patch) => patch.id === id) : undefined)
  const recorded: Moment[] = rows.flatMap((row) => {
    const kind = recordedHistoryKind(row)
    if (!kind) return []
    const patch = patchOf(row.patchVariantId)
    return [
      {
        key: row.id ?? row.changeSetId ?? `${row.patchVariantId}:${kind}`,
        kind,
        date: patchDay(patch, row.patch?.code ?? patch?.code),
        precision: "DAY",
        title: "",
        body: row.summary ?? undefined,
        images: [],
        patchVariantId: row.patchVariantId,
        patch,
      } satisfies Moment,
    ]
  })
  const written: Moment[] = entries.map((entry) => ({
    key: entry.id,
    kind: entry.kind,
    date: entry.happenedOn ?? null,
    precision: entry.datePrecision ?? null,
    title: entry.title,
    body: entry.body || undefined,
    formerName: entry.formerName,
    images: entry.images,
    patchVariantId: entry.patchVariantId,
    patch: patchOf(entry.patchVariantId),
    sourceUrl: entry.sourceUrl,
  }))
  return mergeHeroHistory(withRelease(recorded, release), written)
}

/** Wide art keeps its shape in the strip; icons and heads stay square. */
export function momentImageShape(media: HeroMedia) {
  return heroHistoryImageShape(media.currentVersion?.width, media.currentVersion?.height)
}

/** The words editors call a picture by when it is no skin and no name, each with its English (ADR-044). */
const PICTURE_WORDS: Readonly<Record<string, string>> = {
  "Nội tại": "Passive",
  "Chiêu cuối": "Ultimate",
  "Hình nền mặc định cũ": "Old default art",
  "Gương mặt cũ": "Old face",
}

/**
 * A picture's label in the reader's language: labels are stored once, in Vietnamese. A name, such as the hero's former
 * one, or a label this list does not know is the same in every language.
 */
export function historyPictureLabel(label: string, text: (vietnamese: string, english: string) => string): string {
  const slot = /^Chiêu (\d)$/.exec(label)?.[1]
  if (slot) return text(`Chiêu ${slot}`, `Ability ${slot}`)
  const english = PICTURE_WORDS[label]
  return english ? text(label, english) : label
}

const BASE_SKIN = /^(.+)-(?:mac-dinh|heroskin|default)-1$/

/**
 * What a picture of a moment is called (ADR-044): a picture that names one of the hero's skins takes that skin's name
 * in the reader's language, with its label (such as the years the art was used) after it; any other picture keeps its
 * label. The hero's own appearance (`<hero>-mac-dinh-1`) is not in the skin catalog, so it is called the default.
 */
export function historyImageCaption(
  image: { label?: string | null; skinKey?: string | null },
  heroCode: string,
  skinNames: ReadonlyMap<string, string>,
  defaultName: string,
): string | null {
  const label = image.label?.trim() || null
  const key = image.skinKey
  if (!key) return label
  const name =
    skinNames.get(key) ?? (key === "default" || BASE_SKIN.exec(key)?.[1] === heroCode ? defaultName : undefined)
  if (!name) return label
  return label ? `${name} · ${label}` : name
}
