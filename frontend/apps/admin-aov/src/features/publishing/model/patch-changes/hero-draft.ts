import type { ChangeSource } from "@/lib/hero-types"
import type { RecordedChange, RecordedChangeSet } from "../../components/patch-changes/patch-change-lines"
import { lineKind } from "./change-line-model"
import {
  changePayload,
  duplicateRows,
  rowProblem,
  rowsFromRecorded,
  recordedFromRow,
  type ChangeRow,
} from "./patch-change-model"

/** Everything an editor writes about one hero in one patch, saved together. */
export interface HeroDraft {
  /** The assessment picked for the whole hero; empty while it follows the lines. */
  kind: string
  summary: string
  rows: ChangeRow[]
  /** The developer's words from the official notes; empty when they give none. */
  reason: string
}

const REASON_LENGTH = 4000

/** Text read in another language is shown for reference and never written as this one. */
const ownSummary = (change: RecordedChangeSet, locale: string) =>
  !change.actualLocale || change.actualLocale === locale ? (change.summary ?? "") : ""
const ownReason = (change: RecordedChangeSet, locale: string) =>
  change.reason?.locale === locale ? change.reason : null

/** What the recorded change says now, or an empty form for a hero the patch does not hold yet. */
export function recordedDraft(change: RecordedChangeSet | undefined, locale: string): HeroDraft {
  if (!change) return { kind: "", summary: "", rows: [], reason: "" }
  return {
    kind: change.overallKind ?? "",
    summary: ownSummary(change, locale),
    rows: rowsFromRecorded(change.changes),
    reason: ownReason(change, locale)?.text ?? "",
  }
}

/** The hero's assessment: the one picked, else the label every line shares. */
export function draftKind(draft: HeroDraft): string {
  if (draft.kind) return draft.kind
  const kinds = new Set(draft.rows.map((row) => lineKind(row, "")))
  return kinds.size === 1 ? [...kinds][0]! : ""
}

/** The lines as they are saved, each with the label it carries. */
const settledRows = (draft: HeroDraft) => draft.rows.map((row) => ({ ...row, kind: lineKind(row, draft.kind) }))
const linesOf = (rows: ChangeRow[]) => JSON.stringify(rows.map(changePayload))

/** The parts of a draft that differ from what is recorded; each is written by a request of its own. */
export interface DraftParts {
  content: boolean
  kind: boolean
  reason: boolean
}

export function changedParts(change: RecordedChangeSet | undefined, draft: HeroDraft, locale: string): DraftParts {
  const recorded = recordedDraft(change, locale)
  const kind = draftKind(draft)
  return {
    content:
      !change ||
      draft.summary.trim() !== recorded.summary.trim() ||
      linesOf(settledRows(draft)) !== linesOf(recorded.rows),
    kind: !!kind && kind !== recorded.kind,
    reason: draft.reason.trim() !== recorded.reason.trim(),
  }
}

/** Nothing written yet, so nothing is lost by dropping it. */
export const isBlankDraft = ({ kind, summary, rows, reason }: HeroDraft) =>
  !kind && !summary.trim() && !rows.length && !reason.trim()

export const hasChanges = (parts: DraftParts) => parts.content || parts.kind || parts.reason

/** What keeps a draft from being saved, said beside the field it is about. */
export interface DraftProblems {
  summary?: string
  /** About the lines as a whole. */
  lines?: string
  /** About one line, by its id. */
  rows: Map<string, string>
  reason?: string
}

/** Mirrors the server's rules for the parts that would be written; null when they can be saved. */
export function draftProblems(draft: HeroDraft, parts: DraftParts, source: ChangeSource): DraftProblems | null {
  const problems: DraftProblems = { rows: new Map() }
  if (parts.content) {
    if (!draft.summary.trim()) problems.summary = "Viết một câu tóm tắt."
    if (!draft.rows.length) problems.lines = "Thêm ít nhất một dòng thay đổi."
    const rows = settledRows(draft)
    const repeated = source === "PATCH_NOTES" ? duplicateRows(rows) : new Set<string>()
    for (const row of rows) {
      const problem = rowProblem(row, source) ?? (repeated.has(row.id) ? "Trùng với một dòng phía trên." : null)
      if (problem) problems.rows.set(row.id, problem)
    }
  }
  if (parts.reason && draft.reason.trim().length > REASON_LENGTH) problems.reason = `Dài quá ${REASON_LENGTH} ký tự.`
  return problems.summary || problems.lines || problems.reason || problems.rows.size ? problems : null
}

/** The body of the request that records or rewrites the summary and the lines. */
export const draftContent = (draft: HeroDraft, locale: string) => ({
  summaryTranslations: [{ locale, summary: draft.summary.trim() }],
  changes: settledRows(draft).map(changePayload),
})

/** The draft as readers will see it: the lines that say something, under the labels they will carry. */
export function draftPreview(
  change: RecordedChangeSet | undefined,
  hero: { id: string; code: string },
  draft: HeroDraft,
  locale: string,
): RecordedChangeSet {
  // The server keeps what a mechanic did before for as long as the lines still name it.
  const before = new Map(change?.changes.map((line) => [line.mechanicKey, line.previous]))
  const lines = settledRows(draft).flatMap((row): RecordedChange[] => {
    // A line without a label yet would be shown under one it will not carry.
    const line = row.kind ? recordedFromRow(row) : null
    return line ? [{ ...line, ...(row.type === "MECHANIC" && { previous: before.get(line.mechanicKey) }) }] : []
  })
  const summary = draft.summary.trim() || change?.summary
  const reason = draft.reason.trim()
  return {
    fromHeroRevisionId: null,
    toHeroRevisionId: null,
    ...change,
    id: change?.id ?? hero.id,
    heroId: hero.id,
    heroCode: hero.code,
    overallKind: draftKind(draft) || null,
    introducesHero: change?.introducesHero ?? draft.kind === "RELEASE",
    summary,
    actualLocale: draft.summary.trim() ? locale : change?.actualLocale,
    reason: reason ? { text: reason, locale, version: 0 } : change?.reason?.locale === locale ? null : change?.reason,
    changes: lines,
  }
}
