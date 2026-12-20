/** A box laid out in a frame of rows: what names it, and how far down the frame its top stands, in pixels. */
export type FoldBox = { key: string; top: number }

/** The part of a folded frame in view: from where, how tall, how many boxes stay out of it, and whether any below. */
export type Fold = { top: number; height: number; hidden: number; below: boolean }

export type FoldOptions = {
  /** The box the fold shows first; the first row when there is none or it is not in the frame. */
  start: string | null
  /** How tall the whole frame is: where a fold over its last rows ends. */
  end: number
  /** How many rows show. */
  rows?: number
  /** How much of the next row shows under them, fading out. */
  peek?: number
  /** How tall the name over a box's part is, kept over a fold that starts further down. */
  headOver?: (key: string) => number
}

/** Room left between the name kept over a fold and the boxes under it. */
const HEAD_GAP = 8

/**
 * Folds boxes laid out in rows down to a few rows: those of the box asked for where it stands further down, else the
 * first, with the edge of the next row under them. A fold never starts so low that it shows fewer rows than it could.
 * None when every row shows anyway, or when it would leave out a single box: one box more is shown rather than folded
 * away behind a button that takes nearly its room.
 */
export function foldRows(boxes: readonly FoldBox[], options: FoldOptions): Fold | null {
  const shown = options.rows ?? 2
  const rows = [...new Set(boxes.map(({ top }) => top))].sort((x, y) => x - y)
  if (rows.length <= shown) return null
  const asked = boxes.find(({ key }) => key === options.start)
  const first = Math.min(Math.max(0, asked ? rows.indexOf(asked.top) : 0), rows.length - shown)
  const from = rows[first]!
  const lead = boxes.find(({ top }) => top === from)!
  const top = first === 0 ? 0 : from - (options.headOver?.(lead.key) ?? 0) - HEAD_GAP
  const after = rows[first + shown]
  const bottom = after == null ? options.end : after + (options.peek ?? 76)
  const hidden = boxes.filter(({ top: at }) => at < from || (after != null && at >= after)).length
  if (hidden <= 1) return null
  return { top, height: bottom - top, hidden, below: after != null }
}
