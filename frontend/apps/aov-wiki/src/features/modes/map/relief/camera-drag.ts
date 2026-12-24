// What a drag over the relief map does. No React and no DOM.

export type DragTool = "turn" | "move"

/** Closer than this there is map outside the picture, so a drag can move it. */
export const CLOSE = 1.15

/**
 * The whole map can only turn. Closer, a drag does what the chosen tool says, and the right button or Shift does the
 * other of the two.
 */
export function dragOf({ zoom, tool, other }: { zoom: number; tool: DragTool; other: boolean }): DragTool {
  if (zoom <= CLOSE) return "turn"
  return (tool === "turn") !== other ? "turn" : "move"
}

/**
 * The tool after a drag. A reader who turned the whole map with the mouse goes on turning it once closer; one who has
 * picked a tool keeps it. A finger moves the closer map unless told otherwise, since two of them turn it.
 */
export function toolAfter({
  tool,
  picked,
  zoom,
  touch,
}: {
  tool: DragTool
  picked: boolean
  zoom: number
  touch: boolean
}): DragTool {
  return !picked && !touch && zoom <= CLOSE ? "turn" : tool
}
