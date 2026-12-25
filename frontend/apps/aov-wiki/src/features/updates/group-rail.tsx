import type { CSSProperties, ReactNode } from "react"
import "./group-rail.css"

/**
 * The name of a group over its entries: its sign and name, then a line in its colour along the whole run, fading where
 * the run ends, as the skin library marks the ranks of a hero's skins.
 */
export function GroupRail({
  mark,
  name,
  count,
  tone,
}: {
  mark?: ReactNode
  name: string
  /** How many stand under it, said from two on. */
  count: number
  /** The colour of the group; a quiet grey without one. */
  tone?: string
}) {
  return (
    <h5 className="wiki-patch-group-rail" data-tail="" style={{ "--rail-tone": tone } as CSSProperties}>
      {mark}
      {name}
      {count > 1 && <small>{count}</small>}
    </h5>
  )
}

/**
 * The part of a group's line over one tile, for tiles that run on from one line of a grid to the next: named where the
 * run or a line of the grid begins, faded where the run ends.
 */
export function TileRail({
  mark,
  name,
  tone,
  head,
  tail,
}: {
  mark?: ReactNode
  name: string
  tone?: string
  head: boolean
  tail: boolean
}) {
  return (
    <span
      className="wiki-patch-group-rail"
      data-joined={!head || undefined}
      data-tail={tail || undefined}
      style={{ "--rail-tone": tone } as CSSProperties}
      aria-hidden="true"
    >
      {head && (
        <>
          {mark}
          {name}
        </>
      )}
    </span>
  )
}
