import { useCallback, useEffect, useState } from "react"
import type { CommunityPost } from "@aov/community-contracts"
import { communityApi } from "../../../lib/community-api"
import { postReads } from "../../../lib/post-reads"
import { useCommunitySession } from "../../../lib/stream-auth"

/** Seconds a post stands on screen, without a break, before it counts as read. */
const STANDS = 5
/** Fine enough to tell when a post many screens tall fills half of one. */
const STEPS = Array.from({ length: 41 }, (_, step) => step / 40)

/**
 * When a post counts as read (ADR-093): at once when the reader opens it (`opened`, or `read` for what they press in
 * it), else after five seconds on screen, half of it in view or half of the screen filled by it, with nothing lying
 * over it. Then it has one more view and, for an account, a place in the history. The writer's own reading and a post
 * that is not published are left alone. `views` are the post's views, with this one.
 */
export function usePostReading(post: CommunityPost, opened: boolean) {
  const { status } = useCommunitySession()
  const [element, watch] = useState<HTMLElement | null>(null)
  const [told, setTold] = useState<{ source: CommunityPost; views: number } | null>(null)
  const account = status === "authenticated"
  const counts = post.status === "PUBLISHED" && !post.own && status !== "loading"
  const read = useCallback(() => {
    if (!counts || !postReads.note(post.id, account)) return
    communityApi.readPost(post.id, account).then(
      ({ views }) => setTold({ source: post, views }),
      () => postReads.undo(post.id, account),
    )
  }, [counts, post, account])
  useEffect(() => {
    if (opened) read()
  }, [opened, read])
  useEffect(() => {
    if (!counts || opened || !element || typeof IntersectionObserver === "undefined") return
    let ticking: number | undefined
    let seconds = 0
    const stop = () => {
      window.clearInterval(ticking)
      ticking = undefined
      seconds = 0
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry || !fills(entry)) return stop()
        ticking ??= window.setInterval(() => {
          seconds = document.visibilityState === "visible" && isOnTop(element) ? seconds + 1 : 0
          if (seconds < STANDS) return
          observer.disconnect()
          stop()
          read()
        }, 1000)
      },
      { threshold: STEPS },
    )
    observer.observe(element)
    return () => {
      observer.disconnect()
      stop()
    }
  }, [counts, opened, element, read])
  return { read, watch, views: told?.source === post ? told.views : (post.views ?? 0) }
}

const fills = ({ isIntersecting, intersectionRatio, intersectionRect, rootBounds }: IntersectionObserverEntry) =>
  isIntersecting && (intersectionRatio >= 0.5 || (!!rootBounds && intersectionRect.height >= rootBounds.height / 2))

/** Whether the middle of what shows of the post is the post itself, rather than a sheet, a viewer or a page over it. */
function isOnTop(element: HTMLElement) {
  const { left, right, top, bottom } = element.getBoundingClientRect()
  const middle = (Math.max(top, 0) + Math.min(bottom, window.innerHeight)) / 2
  return element.contains(document.elementFromPoint((left + right) / 2, middle))
}
