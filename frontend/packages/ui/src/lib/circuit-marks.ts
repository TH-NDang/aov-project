import { circuitMarkShapes } from "../assets/circuit-marks/paths.ts"

export type CircuitMarkId = keyof typeof circuitMarkShapes

export type CircuitMarkPart = { d: string; tone?: "secondary" }

export type CircuitMarkShape = {
  name: string
  viewBox: string
  /** The logo's own colours, for showing the mark as the circuit shows it. A mark without them is drawn in one colour. */
  colors?: { primary: string; secondary?: string }
  parts: readonly CircuitMarkPart[]
}

export const circuitMarks: Record<CircuitMarkId, CircuitMarkShape> = circuitMarkShapes

export const CIRCUIT_MARK_IDS = Object.keys(circuitMarks) as CircuitMarkId[]

/** The circuit pages that have a mark, by page code. */
const MARK_BY_PAGE_CODE: Record<string, CircuitMarkId> = {
  "dau-truong-danh-vong": "aog",
  "arena-of-valor-international-championship": "aic",
  "arena-of-valor-premier-league": "apl",
  "garena-challenger-series-2": "gcs",
  "rov-pro-league-2": "rpl",
  "rov-thailand-esports-premier-league": "tepl",
}

/** The mark of a circuit page, found by the page's code; undefined when none is drawn for it. */
export function circuitMarkOf(pageCode: string | null | undefined): CircuitMarkId | undefined {
  return pageCode ? MARK_BY_PAGE_CODE[pageCode] : undefined
}

/** CSS custom properties that colour a mark: the primary tone, and the secondary tone that defaults to it. */
export const CIRCUIT_MARK_PRIMARY = "--circuit-mark-primary"
export const CIRCUIT_MARK_SECONDARY = "--circuit-mark-secondary"

/** The fill of a part: the colour of the text around it unless the tone's variable is set. */
export function circuitMarkFill(part: CircuitMarkPart) {
  const primary = `var(${CIRCUIT_MARK_PRIMARY}, currentColor)`
  return part.tone === "secondary" ? `var(${CIRCUIT_MARK_SECONDARY}, ${primary})` : primary
}
