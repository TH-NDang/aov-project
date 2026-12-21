import type { GameContent, Selection, SeriesContent, SourceCorrection, SourceFault } from "@aov/community-contracts"
import { youtubeVideoId } from "./vod"

export const MAX_SOURCE_CORRECTIONS = 20
export const MAX_CORRECTION_NOTE = 300

/** What an editor fills in of a point; the rest comes from the game and its match. */
export type CorrectionDraft = {
  fault: SourceFault
  sourceUrl: string
  teamId: string
  written: Selection | null
  correct: Selection | null
  note: string
  /** Whether the point carries the second of the video at which the draft stood on screen. */
  seen: boolean
  /** Whether nobody can tell what is right, as no video is left; only a pick or a ban can be in doubt. */
  unsettled: boolean
}

const isTurn = (draft: CorrectionDraft) => draft.fault === "PICK" || draft.fault === "BAN"

/** The page a match was taken from: that of its result, else its own source unless that is the video of the match. */
export function sourceOfMatch(series: Pick<SeriesContent, "result" | "sourceUrl"> | undefined): string {
  const page = [series?.result?.sourceUrl, series?.sourceUrl].find((url) => url && !youtubeVideoId(url))
  return page ?? ""
}

/** The second of the game's video that shows its finished draft, or the start of it while only that is known. */
export function draftSecond(content: Pick<GameContent, "draft" | "sourceUrl">): number | null {
  return (youtubeVideoId(content.sourceUrl) && (content.draft?.lockedSecond ?? content.draft?.startSecond)) || null
}

const isPage = (url: string) => /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(url)
const same = (a: Selection | null, b: Selection | null) => (a?.id || a?.name) === (b?.id || b?.name)

/** Why a point cannot be kept yet, as the service would say; null once it can. */
export function correctionProblem(draft: CorrectionDraft): string | null {
  if (!isPage(draft.sourceUrl.trim())) return "Dán link trang ghi sai, bắt đầu bằng https://."
  if (draft.fault === "OTHER" && !draft.note.trim()) return "Viết nguồn ghi sai điều gì."
  if (!isTurn(draft)) return null
  if (!draft.teamId) return "Chọn đội."
  if (draft.unsettled) {
    if (!draft.written) return "Chọn tướng nguồn ghi."
    return draft.note.trim() ? null : "Viết vì sao chưa xác minh được."
  }
  if (!draft.written && !draft.correct) return "Chọn tướng nguồn ghi hoặc tướng đúng."
  return same(draft.written, draft.correct) ? "Tướng nguồn ghi và tướng đúng phải khác nhau." : null
}

/** The point as the game keeps it, checked on `today` (yyyy-mm-dd). */
export function correctionOf(draft: CorrectionDraft, content: GameContent, today: string): SourceCorrection {
  const turn = isTurn(draft)
  const unsettled = turn && draft.unsettled
  const second = draft.seen && !unsettled ? draftSecond(content) : null
  return {
    sourceUrl: draft.sourceUrl.trim(),
    fault: draft.fault,
    ...(turn && { teamId: draft.teamId }),
    ...(turn && draft.written && { written: draft.written }),
    ...(turn && draft.correct && !unsettled && { correct: draft.correct }),
    ...(second != null && { evidenceUrl: content.sourceUrl, evidenceSecond: second }),
    checkedOn: today,
    ...(draft.note.trim() && { note: draft.note.trim() }),
    ...(unsettled && { unsettled: true }),
  }
}
