import type { GameContent } from "@aov/community-contracts"
import { readDraft } from "./draft"
import type { DeskTool } from "./desk"
import type { Place } from "./playback-place"
import type { RecordingProgress } from "./recording-progress"
import type { GameChapter } from "./series-vod"

/** The tool on screen for one game. Until the editor `chose` one it follows what the video shows. */
export type ToolState = { gameId: string | null; tool: DeskTool; chosen: boolean }

/**
 * The tool a phase of the game asks for; null outside the game, where the one that is open stays. The line-ups hold the
 * draft as well, so they stand for the bans and picks and for the wait after them.
 */
export function toolOfPlace(place: Place, gameId: string | null): DeskTool | null {
  if (place.kind === "between" || place.chapter.gameId !== gameId) return null
  return place.kind === "draft" || place.kind === "wait" ? "lineup" : "moments"
}

/** The tool a game opens with where the video says nothing about it: the moments once it is under way. */
export const openingTool = (chapter: GameChapter): DeskTool => (chapter.live ? "moments" : "lineup")

/** Another game, or another phase of the same one, moves the tool unless the editor chose it for this game. */
export function followTool(state: ToolState, gameId: string | null, wanted: DeskTool | null): ToolState {
  if (state.gameId !== gameId) return { gameId, tool: wanted ?? state.tool, chosen: false }
  if (state.chosen || !wanted || wanted === state.tool) return state
  return { ...state, tool: wanted }
}

export const chooseTool = (state: ToolState, tool: DeskTool): ToolState => ({ ...state, tool, chosen: true })

const TURNS = 18

/** What a tool's tab carries beside its name: a count, or a dot for something that should be there by now. */
export type ToolMark = { count: string | null; lacks: string | null }

/**
 * Counts and gaps of one game. Gaps are only told while recording, and only once the game is past the point where they
 * would have been recorded: players and spells after the draft, the end and the winner after the game.
 */
export function toolMarks(
  content: GameContent,
  chapter: GameChapter,
  progress: RecordingProgress,
  moments: number,
  options: { recording: boolean; followed: boolean },
): Record<DeskTool, ToolMark> {
  const done = (id: string) => progress.steps.find((step) => step.id === id)?.status === "done"
  // A step the period of the game does not record is not lacking.
  const lacks = (id: string) => {
    const step = progress.steps.find((own) => own.id === id)
    return !!step && !step.skipped && step.status !== "done"
  }
  const draft = readDraft(content)
  const turns = draft.turns.length
  const counted = turns > 0 || (options.recording && draft.startSecond != null)
  const drafted = chapter.live || draft.lockedSecond != null || done("heroes")
  const open = [lacks("players") && "tuyển thủ", lacks("spells") && "phụ trợ"].filter(Boolean)
  // Another game after it says this one is over, also where nobody recorded its end.
  const over = content.winner != null || chapter.ended || (chapter.live && options.followed)
  const result = [!content.winner && "đội thắng", !chapter.ended && "thời lượng"].filter(Boolean)
  const gap = (list: (string | false)[]) => (options.recording && list.length ? `thiếu ${list.join(", ")}` : null)
  return {
    // The draft is counted until its last turn; the players and their parts are what the line-ups lack after it.
    lineup: { count: counted && turns < TURNS ? `${turns}/${TURNS}` : null, lacks: drafted ? gap(open) : null },
    moments: { count: moments > 0 ? String(moments) : null, lacks: null },
    game: { count: null, lacks: over ? gap(result) : null },
  }
}
