import type { MouseEvent, ReactNode } from "react"
import { Link } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { targetOf, watchHref } from "../lib/watch-routes"
import { Tip } from "./stream-tip"
import { placeNow } from "./video-place"
import { watch } from "./watch-session"

/** What a link says that was pressed to be watched: the page of the match then plays it by itself. */
const TO_PLAY = { play: true }

/**
 * Leads into the video of a match, at a game, a second of it or a second of the video. Where that video is open in the
 * room on the page, or beside the page of a wide window, it goes there and the page stays. Its `label` names it and is
 * shown when it is pointed at.
 */
export function WatchLink({
  seriesId,
  game,
  at,
  second,
  label,
  className,
  children,
}: {
  seriesId: string
  game?: number
  at?: number
  second?: number
  label?: string
  className?: string
  children: ReactNode
}): ReactNode {
  const wide = usePageLayout() === "wide"
  const press = (event: MouseEvent) => {
    const { match, player, length } = watch.view()
    if (match?.seriesId !== seriesId || player === "CLOSED") return
    if (!wide && placeNow()?.seriesId !== seriesId) return
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const target = targetOf(match, { game: game ?? null, at: at ?? null, second: second ?? null }, length)
    if (!target) return
    event.preventDefault()
    watch.go(target)
  }
  const link = (
    <Link
      to={watchHref(seriesId, { game, at, second })}
      state={TO_PLAY}
      className={className}
      aria-label={label}
      onClick={press}
    >
      {children}
    </Link>
  )
  return label ? <Tip label={label}>{link}</Tip> : link
}
