import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { activePagesQuery } from "./feed-queries"
import { seenPages } from "./seen-pages"

/** Counts a page as caught up with to the moment `until`, that of a video of it, once both are known. */
export function useSeenPage(id: string | null | undefined, until: string | null | undefined) {
  useEffect(() => {
    if (id && until) seenPages.see(id, Date.parse(until))
  }, [id, until])
}

/**
 * Counts a page that is open as caught up with: to the newest thing the row over the feed knew of it, as something
 * newer may not be on the page yet, or to now where the row knew nothing.
 */
export function useOpenedPage(id: string | undefined) {
  const [opened] = useState(() => new Date().toISOString())
  const row = useQuery({ ...activePagesQuery, enabled: false }).data?.items
  useSeenPage(id, row?.find((page) => page.id === id)?.latestAt ?? opened)
}
