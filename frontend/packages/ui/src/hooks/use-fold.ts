import { useLayoutEffect, useRef, useState, type RefObject } from "react"
import { foldRows, type Fold } from "../lib/fold-rows"

export type { Fold } from "../lib/fold-rows"

type FoldSettings = {
  /** Off on a phone, where the boxes slide sideways instead. */
  enabled: boolean
  /** The box the fold shows first: the round on now or next, or the one to work on. */
  start: string | null
  /** Names what the frame holds; a change measures it again. */
  version: string
  rows?: number
  peek?: number
}

/**
 * Folds a frame of boxes to a few rows (two unless asked), the rows of the box given where it lies further down, with
 * the edge of the next row fading out under them. The frame marks each box with `data-box="<key>"`, each part of boxes
 * with `data-fold-part` and the name over a part with `data-fold-head`, which a fold starting inside the part keeps
 * over it. Opening it shows every box, the one at the top of the fold kept where it stood on the page; folding it again
 * brings the frame back into view. The frame sets `overflow: hidden` and `max-height: fold.height` while `fold` is set.
 */
export function useFold(frame: RefObject<HTMLElement | null>, { enabled, start, version, rows, peek }: FoldSettings) {
  const [open, setOpen] = useState(false)
  const [fold, setFold] = useState<Fold | null>(null)
  const kept = useRef<{ key: string; y: number } | null>(null)
  useLayoutEffect(() => {
    const box = frame.current
    if (!box || !enabled) return setFold(null)
    if (open) return
    const measure = () => {
      const origin = box.getBoundingClientRect().top - box.scrollTop
      const items = [...box.querySelectorAll<HTMLElement>("[data-box]")]
      const found = foldRows(
        items.map((item) => ({
          key: item.dataset.box ?? "",
          top: Math.round(item.getBoundingClientRect().top - origin),
        })),
        {
          start,
          end: box.scrollHeight,
          rows,
          peek,
          headOver: (key) =>
            items
              .find((item) => item.dataset.box === key)
              ?.closest("[data-fold-part]")
              ?.querySelector<HTMLElement>("[data-fold-head]")?.offsetHeight ?? 0,
        },
      )
      setFold((now) =>
        now && found && now.top === found.top && now.height === found.height && now.hidden === found.hidden
          ? now
          : found,
      )
    }
    measure()
    if (typeof ResizeObserver === "undefined") return
    const watch = new ResizeObserver(measure)
    watch.observe(box)
    for (const part of box.querySelectorAll("[data-fold-part]")) watch.observe(part)
    return () => watch.disconnect()
  }, [frame, enabled, start, version, open, rows, peek])
  // The fold stands at its place in the frame, which does not scroll by itself.
  useLayoutEffect(() => {
    if (frame.current && fold && !open) frame.current.scrollTop = fold.top
  }, [frame, fold, open])
  // Once opened or folded the page moves so that what was read stays in sight.
  useLayoutEffect(() => {
    const box = frame.current
    const held = kept.current
    kept.current = null
    if (!box) return
    if (open && held) {
      const item = box.querySelector<HTMLElement>(`[data-box="${CSS.escape(held.key)}"]`)
      if (item) window.scrollBy(0, item.getBoundingClientRect().top - held.y)
    } else if (!open) {
      const top = box.getBoundingClientRect().top
      if (top < 0) window.scrollBy(0, top - 120)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when it opens or folds, never as boxes change
  }, [open])
  const toggle = () => {
    const box = frame.current
    if (box && !open) {
      const edge = box.getBoundingClientRect().top
      const item = [...box.querySelectorAll<HTMLElement>("[data-box]")].find(
        (entry) => entry.getBoundingClientRect().bottom > edge + 1,
      )
      if (item?.dataset.box) kept.current = { key: item.dataset.box, y: item.getBoundingClientRect().top }
    }
    setOpen(!open)
  }
  return { open, fold: open ? null : fold, folds: fold != null, toggle }
}
