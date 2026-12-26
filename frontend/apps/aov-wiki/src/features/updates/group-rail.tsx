import type { ReactNode } from "react"
import "./group-rail.css"

/**
 * The name of a group over its entries: its sign and name, then a quiet line along the whole run, fading where
 * the run ends, as the skin library marks the ranks of a hero's skins.
 */
export function GroupRail({
  as: Tag = "h5",
  mark,
  name,
  count,
}: {
  as?: "h4" | "h5"
  mark?: ReactNode
  name: string
  /** How many stand under it, said from two on. */
  count: number
}) {
  return (
    <Tag className="wiki-patch-group-rail" data-tail="">
      {mark}
      {name}
      {count > 1 && <small>{count}</small>}
    </Tag>
  )
}

/**
 * The part of a group's line over one tile, for tiles that run on from one line of a grid to the next: named where the
 * run or a line of the grid begins, faded where the run ends.
 */
export function TileRail({ mark, name, head, tail }: { mark?: ReactNode; name: string; head: boolean; tail: boolean }) {
  return (
    <span
      className="wiki-patch-group-rail"
      data-joined={!head || undefined}
      data-tail={tail || undefined}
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
