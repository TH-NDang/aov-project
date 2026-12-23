import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { ActivePage } from "@aov/community-contracts"
import { OfficialBadge } from "@aov/ui/components/official-badge"
import { PageMark } from "../../../components/page-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { useFollowedIds } from "../../../lib/community-queries"
import { activePagesQuery } from "../../../lib/feed-queries"
import { FEED_PAGES_PATH } from "../../../lib/people-lists"
import { useNow } from "../../../lib/use-now"
import { followedFirst, isNew } from "../model/feed-order"
import "./active-pages.css"

/** Places held while the pages are read, so the feed under them does not move. */
const PLACES = 10

/**
 * The pages that posted or published a video lately, as round pictures over the feed: those the reader follows first,
 * a bright ring around one that has something from the last day. Each opens its page; the last leads to every page.
 */
export function ActivePages() {
  const { text } = useStreamLocale()
  const pages = useQuery(activePagesQuery)
  const followed = useFollowedIds()
  const now = useNow()
  if (pages.isError || pages.data?.items.length === 0) return null
  return (
    <nav className="ap" aria-label={text("Trang vừa đăng", "Pages with something new")}>
      <ul>
        {pages.data
          ? followedFirst(pages.data.items, followed).map((page) => (
              <li key={page.id}>
                <Round page={page} fresh={isNew(page.latestAt, now)} />
              </li>
            ))
          : Array.from({ length: PLACES }, (_, at) => (
              <li key={at} aria-hidden="true">
                <span className="ap-page">
                  <span className="ap-ring">
                    <span className="hub-skeleton ap-picture" />
                  </span>
                </span>
              </li>
            ))}
        {pages.data && (
          <li>
            <Link className="ap-page" to={FEED_PAGES_PATH}>
              <span className="ap-ring">
                <span className="ap-picture" data-all="">
                  <StreamIcon name="chevronRight" size={20} />
                </span>
              </span>
              <span className="ap-name">{text("Tất cả trang", "All pages")}</span>
            </Link>
          </li>
        )}
      </ul>
    </nav>
  )
}

function Round({ page, fresh }: { page: ActivePage; fresh: boolean }) {
  const { text } = useStreamLocale()
  return (
    <Link className="ap-page" to={`/pages/${page.code}`}>
      <span className="ap-ring" data-fresh={fresh || undefined}>
        <span className="ap-picture">
          <PageMark kind={page.kind} code={page.code} name={page.name} url={page.avatarUrl} size={56} />
        </span>
        {page.official && (
          <span className="ap-tick">
            <OfficialBadge label={text("Kênh chính thức", "Official channel")} />
          </span>
        )}
      </span>
      <span className="ap-name">{page.name}</span>
      {fresh && <span className="sr-only">{text("Có bài mới", "New posts")}</span>}
    </Link>
  )
}
