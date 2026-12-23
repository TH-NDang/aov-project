import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import type { ReleaseDate, ReleasePrecision, ReleaseSource, ReleaseSourceKind } from "@/lib/api/publishing-api"

/** Release dates are read for the Vietnamese market first; the data is kept per market so others can follow. */
export const RELEASE_REGION = "VN"

/** The most sources one release lists, as the backend allows. */
export const MAX_RELEASE_SOURCES = 8

export const precisionLabels: Record<ReleasePrecision, string> = {
  DAY: "Biết ngày",
  MONTH: "Chỉ biết tháng",
  YEAR: "Chỉ biết năm",
}

/** What each kind of source is called, in the order an editor usually lists them. */
export const sourceKindLabels: Record<ReleaseSourceKind, string> = {
  PATCH_NOTE: "Bài cập nhật",
  OFFICIAL_POST: "Bài viết chính thức",
  OFFICIAL_VIDEO: "Video chính thức",
  CROSS_CHECK: "Đối chiếu",
  OTHER: "Khác",
}

/** A release as precisely as it is known: a day, a month and year, or a year. */
export function releaseText(value: Pick<ReleaseDate, "releasedOn" | "datePrecision">) {
  if (value.datePrecision === "YEAR") return `năm ${value.releasedOn.slice(0, 4)}`
  if (value.datePrecision === "MONTH")
    return `tháng ${Number(value.releasedOn.slice(5, 7))}/${value.releasedOn.slice(0, 4)}`
  return formatCalendarDate(value.releasedOn)
}

/** What the date field holds for a precision: yyyy-mm-dd, yyyy-mm or yyyy. */
export function fieldValue(releasedOn: string, precision: ReleasePrecision) {
  return precision === "DAY" ? releasedOn : precision === "MONTH" ? releasedOn.slice(0, 7) : releasedOn.slice(0, 4)
}

/** The day stored for a field value: the first of the month or the year when only those are known. */
export function storedDay(value: string, precision: ReleasePrecision) {
  return precision === "DAY" ? value : precision === "MONTH" ? `${value}-01` : `${value}-01-01`
}

/** A source row of the form; the note and link are kept as typed until saving. */
export interface SourceDraft {
  kind: ReleaseSourceKind
  url: string
  note: string
}

export const sourceDrafts = (sources: readonly ReleaseSource[] = []): SourceDraft[] =>
  sources.map((source) => ({ kind: source.kind, url: source.url, note: source.note ?? "" }))

/** A link the backend takes: http or https, with no space. */
export const isWebLink = (value: string) => /^https?:\/\/\S+$/.test(value)

/**
 * The sources to save, rows left empty dropped, or what is wrong with them. A link is checked here so the editor sees
 * the row at fault before the request.
 */
export function sourcesToSave(drafts: readonly SourceDraft[]): { sources: ReleaseSource[] } | { problem: string } {
  const sources: ReleaseSource[] = []
  for (const [index, draft] of drafts.entries()) {
    const url = draft.url.trim()
    const note = draft.note.trim()
    if (!url && !note) continue
    if (!isWebLink(url)) return { problem: `Nguồn ${index + 1} cần một liên kết http(s).` }
    if (sources.some((source) => source.url === url)) return { problem: `Nguồn ${index + 1} đã có ở trên.` }
    sources.push({ kind: draft.kind, url, note: note || null })
  }
  if (sources.length > MAX_RELEASE_SOURCES) return { problem: `Tối đa ${MAX_RELEASE_SOURCES} nguồn.` }
  return { sources }
}

/** Whether a date rests only on cross-checks, which can never carry the market's date (ADR-053). */
export const onlyCrossChecks = (sources: readonly ReleaseSource[]) =>
  sources.length > 0 && sources.every((source) => source.kind === "CROSS_CHECK")

/** A short name for a source's site, so a list of links reads without opening them. */
export function sourceSite(url: string) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "")
    if (host === "youtu.be" || host.endsWith("youtube.com")) return "YouTube"
    return host
  } catch {
    return url
  }
}
