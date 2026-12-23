import type { ReleasePrecision, ReleaseSourceKind, SaveReleaseDate } from "@/lib/api/publishing-api"
import { isWebLink } from "@/features/publishing/model/release-dates"
import { isCopy } from "@/features/translations/typed-texts"
import type { SheetRow, SkinBadge } from "./skins-model"

/** What was typed on a line and is not saved yet. */
export interface TypedCells {
  date?: string
  /** Where the date was read; only beside a date. */
  source?: string
  english?: string
  /** A badge picked, or none on purpose. */
  badge?: SkinBadge | null
}

export interface TypedRow {
  row: SheetRow
  cells: TypedCells
}
export type TypedRows = ReadonlyMap<string, TypedRow>

const FIRST_YEAR = 2016
const LAST_YEAR = 2100

function stored(year: number, month: number, day: number, datePrecision: ReleasePrecision) {
  const date = new Date(Date.UTC(year, month - 1, day))
  if (year < FIRST_YEAR || year > LAST_YEAR || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day)
    return null
  return { releasedOn: date.toISOString().slice(0, 10), datePrecision }
}

/**
 * Reads a date as it is said in Vietnamese: day/month/year, month/year when only that is known, or a year. The
 * separators can be left out, which a phone's number keys lack, and a date copied from a data file works too.
 */
export function readDate(text: string) {
  const parts = text.trim().split(/[/.\-\s]+/)
  if (!parts.every((part) => /^\d+$/.test(part))) return null
  if (parts.length === 1) {
    const [digits] = parts as [string]
    if (digits.length === 4) return stored(+digits, 1, 1, "YEAR")
    if (digits.length === 6) return stored(+digits.slice(2), +digits.slice(0, 2), 1, "MONTH")
    if (digits.length === 8) return stored(+digits.slice(4), +digits.slice(2, 4), +digits.slice(0, 2), "DAY")
    return null
  }
  const numbers = parts.map(Number)
  if (parts.length === 2) return stored(numbers[1]!, numbers[0]!, 1, "MONTH")
  if (parts.length !== 3) return null
  return parts[0]!.length === 4
    ? stored(numbers[0]!, numbers[1]!, numbers[2]!, "DAY")
    : stored(numbers[2]!, numbers[1]!, numbers[0]!, "DAY")
}

/** A recorded date written the way one is typed, so the column reads alike whether a date is typed or known. */
export function dateText({ releasedOn, datePrecision }: Pick<SaveReleaseDate, "releasedOn" | "datePrecision">) {
  const [year, month, day] = releasedOn.split("-").map(Number)
  return { DAY: `${day}/${month}/${year}`, MONTH: `${month}/${year}`, YEAR: `${year}` }[datePrecision]
}

/** What a link most likely is; the full form of the date can say otherwise. */
export function sourceKindOf(url: string): ReleaseSourceKind {
  const { hostname, pathname } = new URL(url)
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(hostname)) return "OFFICIAL_VIDEO"
  if (!/(^|\.)garena\.vn$/.test(hostname)) return "OTHER"
  return /cap-nhat|phien-ban|patch/.test(pathname) ? "PATCH_NOTE" : "OFFICIAL_POST"
}

type Problems = Partial<Record<"date" | "english", string>>

/** What keeps the typed cells of a line from being saved, said beside the cell. */
export function cellProblems({ row, cells }: TypedRow): Problems {
  const problems: Problems = {}
  if (cells.date !== undefined) {
    if (!readDate(cells.date)) problems.date = "Gõ như 8/4/2026, 4/2026 hoặc 2026"
    else if (cells.source && !isWebLink(cells.source.trim())) problems.date = "Link cần bắt đầu bằng https://"
  }
  if (cells.english !== undefined) {
    if (!cells.english.trim()) problems.english = "Tên tiếng Anh đang trống"
    else if (isCopy(cells.english, row.title)) problems.english = "Đang giống tiếng Việt"
  }
  return problems
}

/** The date to record. One with its source was just read there, so it is checked; one without waits for review. */
export function releaseToSave({ date = "", source: typed }: TypedCells): SaveReleaseDate {
  const source = typed?.trim()
  return {
    ...readDate(date)!,
    sources: source ? [{ kind: sourceKindOf(source), url: source, note: null }] : [],
    note: null,
    reviewed: !!source,
    expectedVersion: null,
  }
}

/** The changes to one skin that go into a version of its hero. */
export interface SkinEdit {
  row: SheetRow
  cells: Pick<TypedCells, "english" | "badge">
}

/** What can be saved now: dates one by one, names and badges hero by hero. */
export interface ReadyCells {
  dates: TypedRow[]
  heroes: { heroId: string; skins: SkinEdit[] }[]
}

const cellCount = ({ date, english, badge }: TypedCells) =>
  [date, english, badge].filter((cell) => cell !== undefined).length

export function readyCells(typed: TypedRows) {
  const ready: ReadyCells = { dates: [], heroes: [] }
  let count = 0
  let waiting = 0
  for (const entry of typed.values()) {
    const problems = cellProblems(entry)
    const { row, cells } = entry
    count += cellCount(cells)
    waiting += Object.keys(problems).length
    if (cells.date !== undefined && !problems.date) ready.dates.push(entry)
    const change: SkinEdit["cells"] = {}
    if (cells.english !== undefined && !problems.english) change.english = cells.english.trim()
    if (cells.badge !== undefined) change.badge = cells.badge
    if (!Object.keys(change).length) continue
    const hero = ready.heroes.find(({ heroId }) => heroId === row.heroId)
    if (hero) hero.skins.push({ row, cells: change })
    else ready.heroes.push({ heroId: row.heroId, skins: [{ row, cells: change }] })
  }
  return { ready, count, waiting }
}

/** The typed cells of a line after a change, or nothing when it is back to what is recorded. */
export function withCells({ row, cells }: TypedRow, change: TypedCells): TypedCells | null {
  const next = { ...cells, ...change }
  if (!next.date?.trim()) {
    delete next.date
    delete next.source
  } else if (!next.source?.trim()) delete next.source
  if (next.english !== undefined && next.english.trim() === (row.english ?? "")) delete next.english
  if (next.badge !== undefined && (next.badge?.code ?? null) === (row.badge?.code ?? null)) delete next.badge
  return Object.keys(next).length ? next : null
}
