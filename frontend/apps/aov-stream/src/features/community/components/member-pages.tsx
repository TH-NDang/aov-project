import { Link } from "react-router"
import { useInfiniteQuery } from "@tanstack/react-query"
import type { CommunityMember } from "@aov/community-contracts"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { ProfileMark } from "../../../components/page-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import "./member-pages.css"

/** Pages on the shelf before "See all". */
const SHOWN = 12

/** The pages a member follows, read once for the shelf and the sheet that lists them all. */
export const useFollowedPages = (memberId: string, enabled = true) =>
  useInfiniteQuery({
    queryKey: communityKeys.memberFollows(memberId, "following/pages", 0),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => communityApi.memberFollowedPages(memberId, pageParam),
    getNextPageParam: nextPageOf,
    enabled,
  })

/**
 * The teams, players and creators a member follows, on one shelf that scrolls sideways: whom someone supports says who
 * they are before their first post does. `more` opens them all. Nothing for a member who follows no page.
 */
export function MemberPages({ member, more }: { member: CommunityMember; more: () => void }) {
  const { text } = useStreamLocale()
  const pages = useFollowedPages(member.id, member.following !== 0).data?.pages
  const items = pages?.flatMap((page) => page.items) ?? []
  if (!items.length) return null
  return (
    <section className="mp" aria-labelledby="member-pages">
      <header>
        <h2 id="member-pages">{text("Trang đang theo dõi", "Pages followed")}</h2>
        {(pages?.[0]?.totalElements ?? 0) > SHOWN && (
          <button type="button" aria-haspopup="dialog" onClick={more}>
            {text("Xem tất cả", "See all")}
            <StreamIcon name="arrow" size={15} />
          </button>
        )}
      </header>
      <ul>
        {items.slice(0, SHOWN).map((page) => (
          <li key={page.id}>
            <Link to={`/pages/${page.code}`}>
              <ProfileMark profile={page} size={52} />
              <span>{page.content?.shortName || page.content?.name || page.code}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
