import { useCallback, useRef, type ReactNode, type RefObject } from "react"
import { PartedHead } from "@/components/parted-head"
import { useWideBox } from "@/hooks/use-wide-box"
import "./split-page.css"

/** How wide the page is when the list and an entry fit side by side, in pixels. */
const SPLIT = 960

/** Whether the list and what is opened from it stand side by side. */
export function useSplit() {
  const root = useRef<HTMLDivElement>(null)
  const split = useWideBox(root, SPLIT)
  /** Before the first measure every page counts as wide, so an effect asks here instead. */
  const fits = useCallback(() => split && (root.current?.getBoundingClientRect().width || SPLIT) >= SPLIT, [split])
  return { root, split, fits }
}

/**
 * A list beside the entry being worked on. Where the two do not fit next to each other they take turns: the list, then
 * the entry with a way back to it, marked `data-way-back`.
 */
export function SplitPage({
  root,
  split,
  title,
  within,
  counts,
  actions,
  wideList = false,
  listLabel,
  list,
  open,
  children,
}: {
  root: RefObject<HTMLDivElement | null>
  split: boolean
  title: string
  /** The address of the part being read, for the tabs of a page made of parts. */
  within: string
  /** How many entries each part holds, by its address. */
  counts?: Record<string, number | undefined>
  actions?: ReactNode
  /** The list is what fills the page, such as a wall of pictures, and the entry a pane at its side. */
  wideList?: boolean
  listLabel: string
  list: ReactNode
  open: boolean
  children: ReactNode
}) {
  return (
    <div ref={root} className="spl-page" data-split={split || undefined} data-open={open || undefined}>
      <PartedHead title={title} within={within} counts={counts}>
        {actions}
      </PartedHead>
      <div className="spl-panes" data-wide-list={wideList || undefined}>
        <section className="spl-list" aria-label={listLabel}>
          {list}
        </section>
        <div className="spl-entry">{children}</div>
      </div>
    </div>
  )
}
