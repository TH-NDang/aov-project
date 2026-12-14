import "./peek-corner.css"

/**
 * The turned-down corner of something that opens a quick look in place, such as a match of a bracket or of a table:
 * the corner lifts as it is pointed at or focused, as a page is lifted to see under it. It stands in the top right
 * corner of the nearest positioned box, which says in its own words what pressing it does.
 */
export function PeekCorner() {
  return <span className="peek-corner" aria-hidden="true" />
}
