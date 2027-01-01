import { useState } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { OfficialMark } from "../../../components/official-name"
import { PageMark } from "../../../components/page-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { useFollowedPages } from "../../../lib/community-queries"
import { activePagesQuery, liveNowQuery } from "../../../lib/feed-queries"
import { CHANNELS_PATH } from "../../../lib/people-lists"
import { seenPages } from "../../../lib/seen-pages"
import { useCommunitySession } from "../../../lib/stream-auth"
import { useHomeRegion } from "../../../lib/use-home-region"
import { useNow } from "../../../lib/use-now"
import { pagesRow, type RowPage } from "../model/feed-order"
import "./active-pages.css"

/** Places held while the pages are read, so the feed under them does not move. */
const PLACES = 10

/**
 * The pages that posted or published a video lately, as round pictures over the feed in the order they matter to the
 * reader (`pagesRow`), a bright ring around one with something from the last day that they have not seen and a word on
 * one that is live. Each opens its page; the last leads to every channel. The row waits until all that orders it is
 * known and then stays as it is, so no picture moves away from under a finger.
 */
export function ActivePages() {
  const { text } = useStreamLocale()
  const pages = useQuery(activePagesQuery)
  const live = useQuery(liveNowQuery)
  const follows = useFollowedPages()
  const session = useCommunitySession().status
  const home = useHomeRegion()
  const now = useNow()
  const [seen] = useState(seenPages.all)
  if (pages.isError || pages.data?.items.length === 0) return null
  const known =
    home !== undefined &&
    session !== "loading" &&
    !(session === "authenticated" && follows.isPending && !follows.failureCount) &&
    !(live.isPending && !live.failureCount)
  const row =
    pages.data &&
    known &&
    pagesRow(pages.data.items, {
      home,
      followed: new Set(follows.data?.items.map(({ id }) => id)),
      seen,
      live: new Set(live.data?.live.flatMap(({ channel }) => channel.pageId ?? [])),
      now,
    })
  return (
    <nav className="ap" aria-label={text("Trang vừa đăng", "Pages with something new")}>
      <ul>
        {row
          ? row.map((one) => (
              <li key={one.page.id}>
                <Round {...one} />
              </li>
            ))
          : Array.from({ length: PLACES }, (_, at) => (
              <li key={at} aria-hidden="true">
                <span className="ap-page">
                  <span className="ap-ring">
                    <span className="hub-skeleton ap-picture" />
                  </span>
                  <span className="ap-name" />
                </span>
              </li>
            ))}
        {row && (
          <li>
            <Link className="ap-page" to={CHANNELS_PATH}>
              <span className="ap-ring">
                <span className="ap-picture" data-all="">
                  <StreamIcon name="chevronRight" size={20} />
                </span>
              </span>
              <span className="ap-name">{text("Tất cả kênh", "All channels")}</span>
            </Link>
          </li>
        )}
      </ul>
    </nav>
  )
}

function Round({ page, live, fresh }: RowPage) {
  const { text } = useStreamLocale()
  return (
    <Link className="ap-page" to={`/pages/${page.code}`}>
      <span className="ap-ring" data-fresh={fresh || undefined} data-live={live || undefined}>
        <span className="ap-picture">
          <PageMark kind={page.kind} code={page.code} name={page.name} url={page.avatarUrl} size={56} />
        </span>
        {page.official && (
          <span className="ap-tick">
            <OfficialMark official="CHANNEL" />
          </span>
        )}
        {live && <span className="ap-live">{text("Trực tiếp", "Live")}</span>}
      </span>
      <span className="ap-name">{page.name}</span>
      {fresh && !live && <span className="sr-only">{text("Có bài mới", "New posts")}</span>}
    </Link>
  )
}
