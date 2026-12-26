import { afterSheetStep, holdSheetEntry } from "@aov/ui/lib/sheet-history"
import { useEffect, useLayoutEffect, useRef } from "react"
import { useLocation, useNavigate } from "react-router"

/** The state of the history entry an open viewer stands on, whoever made it. */
export interface ViewerState {
  skinPreview?: boolean
}

/**
 * Gives the open viewer an entry of its own in the history, so the back button or gesture closes it. `held` is off
 * where the page keeps the open skin in its address: the entry is then the page's, and only the page closes it.
 */
export function useViewerEntry({ open, held, onClose }: { open: boolean; held: boolean; onClose: () => void }) {
  const location = useLocation()
  const navigate = useNavigate()
  const here = location.pathname + location.search + location.hash
  const inHistory = Boolean((location.state as ViewerState | null)?.skinPreview)
  // idle: no entry of ours; pushing: asked for one; in: the current entry is ours.
  const entry = useRef<"idle" | "pushing" | "in">("idle")
  useEffect(() => {
    if (!held) return
    if (open && !inHistory && entry.current === "idle") {
      entry.current = "pushing"
      void navigate(here, { state: { skinPreview: true } satisfies ViewerState, preventScrollReset: true })
    } else if (inHistory && entry.current === "pushing") {
      entry.current = "in"
    } else if (!inHistory && entry.current === "in") {
      // Back left the viewer's entry.
      entry.current = "idle"
      if (open) onClose()
    }
  }, [held, open, inHistory, here, navigate, onClose])
  return {
    /** The current entry is the viewer's: a link out of it takes its place, so back returns to the page under it. */
    inHistory,
    /** Closes the viewer by leaving its history entry when it has one, so the history holds no stale entry. */
    close: () => (entry.current === "in" ? void navigate(-1) : onClose()),
  }
}

/**
 * Gives a video playing in the viewer an entry over the viewer's own, so the back button or gesture first returns to
 * the picture. Gives the way to leave the viewer from there: the video's entry goes before `leave` steps back too.
 */
export function usePlayingEntry(playing: boolean, stop: () => void) {
  const latest = useRef(stop)
  const release = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    latest.current = stop
  })
  useEffect(() => {
    if (!playing) return
    const drop = holdSheetEntry(() => latest.current())
    release.current = drop
    return () => {
      release.current = null
      drop()
    }
  }, [playing])
  return (leave: () => void) => {
    release.current?.()
    stop()
    afterSheetStep(leave)
  }
}
