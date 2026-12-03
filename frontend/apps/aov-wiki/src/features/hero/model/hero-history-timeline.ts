import type { WikiPatch } from "../../../context/wiki-context"
import type { HeroHistoryEntry, HeroMedia } from "../../../lib/hero-api"
import type { PatchChangeRow } from "../../../lib/updates-api"
import { changeSetKind } from "../../../lib/wiki-change-format.ts"

export type MomentKind = HeroHistoryEntry["kind"] | "REWORK"

/** One stop on the hero's timeline, from the recorded patch changes or from an editor. */
export interface Moment {
  key: string
  kind: MomentKind
  /** yyyy-mm-dd, or null when the patch has no known day. */
  date: string | null
  precision: HeroHistoryEntry["datePrecision"]
  title: string
  body?: string
  formerName?: string
  images: { label?: string | null; asset: HeroMedia }[]
  patch?: WikiPatch
  sourceUrl?: string
}

export const KIND_WORDS: Record<MomentKind, [string, string]> = {
  RELEASE: ["Ra mắt", "Release"],
  REWORK: ["Làm lại", "Rework"],
  REPLACED: ["Thay tướng cũ", "Replaced"],
  RENAMED: ["Đổi tên", "Renamed"],
  NEW_LOOK: ["Ngoại hình mới", "New look"],
  MOMENT: ["Dấu ấn", "Moment"],
}

const DAY = /^\d{4}-\d{2}-\d{2}$/u

/** The day a patch came out in the reader's market; a patch named after its day stands in when none is set. */
function patchDay(patch: WikiPatch | undefined, row: PatchChangeRow) {
  const day = patch?.regionalDate?.slice(0, 10)
  if (day && DAY.test(day)) return day
  const code = row.patch?.code ?? patch?.code
  return code && DAY.test(code) ? code : null
}

/**
 * Releases and reworks come from the recorded patch changes; the editors' moments add the hero it replaced, a former
 * name, an old look and other moments. An editor's moment on the same patch as a recorded one tells it with more and
 * takes its place.
 */
export function heroTimeline(rows: PatchChangeRow[], entries: HeroHistoryEntry[], patches: WikiPatch[]) {
  const patchOf = (id: string | null | undefined) => (id ? patches.find((patch) => patch.id === id) : undefined)
  const told = new Set(entries.flatMap((entry) => (entry.patchVariantId ? [entry.patchVariantId] : [])))
  const hasRelease = entries.some((entry) => entry.kind === "RELEASE" || entry.kind === "REPLACED")
  const recorded: Moment[] = rows.flatMap((row) => {
    const kind = changeSetKind(row)
    const release = row.introducesHero || kind === "RELEASE"
    if (!release && kind !== "REWORK") return []
    if ((row.patchVariantId && told.has(row.patchVariantId)) || (release && hasRelease)) return []
    const patch = patchOf(row.patchVariantId)
    return [
      {
        key: row.id ?? row.changeSetId ?? `${row.patchVariantId}:${kind}`,
        kind: release ? "RELEASE" : "REWORK",
        date: patchDay(patch, row),
        precision: "DAY",
        title: "",
        body: row.summary ?? undefined,
        images: [],
        patch,
      } satisfies Moment,
    ]
  })
  const written: Moment[] = entries.map((entry) => ({
    key: entry.id,
    kind: entry.kind,
    date: entry.happenedOn,
    precision: entry.datePrecision,
    title: entry.title,
    body: entry.body || undefined,
    formerName: entry.formerName,
    images: entry.images,
    patch: patchOf(entry.patchVariantId),
    sourceUrl: entry.sourceUrl,
  }))
  // Oldest first, so the section reads as the hero's story; a moment without a day goes last.
  return [...recorded, ...written].sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"))
}

/** Wide art keeps its shape in the strip; icons and heads stay square. */
export function momentImageShape(media: HeroMedia) {
  const width = media.currentVersion?.width ?? 1
  const height = media.currentVersion?.height ?? 1
  return width / height > 1.25 ? "wide" : height / width > 1.25 ? "tall" : "square"
}
