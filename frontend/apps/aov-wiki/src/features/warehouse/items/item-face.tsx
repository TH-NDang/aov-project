import type { ReactNode } from "react"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import "./item-face.css"

/**
 * What a card of the shop board says of an item, each thing in a place of its own whatever the item: the picture with
 * the price under it, the name with what the item is for beside them, and what it gives on a strip along the foot. So
 * a row of cards reads across: names with names, figures with figures. On a phone the card is the picture, the price
 * and the name.
 */
export function ItemFace({
  picture,
  mark,
  price,
  name,
  summary,
  children,
}: {
  picture: ReactNode
  /** What the version being read did to the item, on the picture's corner. */
  mark?: ReactNode
  price?: number | null
  name: string
  summary?: string | null
  /** The strip along the foot. */
  children: ReactNode
}) {
  return (
    <span className="wiki-item-face">
      <span className="wiki-item-face-picture">
        {picture}
        {mark && <span className="wiki-item-face-mark">{mark}</span>}
      </span>
      {price != null && <span className="wiki-item-face-price">{formatGameNumber(price)}</span>}
      <span className="wiki-item-face-words">
        <span className="wiki-item-face-name">{name}</span>
        {summary && <span className="wiki-item-face-summary">{summary}</span>}
      </span>
      <span className="wiki-item-face-foot">{children}</span>
    </span>
  )
}
