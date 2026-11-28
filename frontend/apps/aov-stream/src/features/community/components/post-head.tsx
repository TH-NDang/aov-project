import type { ReactNode } from "react"
import { Link } from "react-router"
import type { CommunityPost, PageCard } from "@aov/community-contracts"
import { profileKindLabels } from "@aov/community-contracts"
import { OfficialName } from "../../../components/official-name"
import { PageMark } from "../../../components/page-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { profileKindEnglish, TimeAgo } from "../../../components/community-ui"
import { useFollowPage } from "../../../lib/community-queries"
import { AuthorMark } from "./post-comments"
import "./post-head.css"

/**
 * The top line of a post: who wrote it, as a mark and a name, and when. A page writes as itself; a member who wrote on
 * a page shows as themselves, with the page after the name where the list holds posts of several pages (`onPage` is
 * false). `page` is missing while the list still reads it. `following` is null for signed-out readers, who see no
 * follow button. `menu` holds the post's other actions, at the end of the line.
 */
export function PostHead({
  post,
  page,
  onPage,
  following,
  menu,
}: {
  post: CommunityPost
  page?: PageCard
  onPage: boolean
  following: Set<string> | null
  menu?: ReactNode
}) {
  const { text } = useStreamLocale()
  const follow = useFollowPage()
  const byPage = post.asPage && page
  const to = page && `/pages/${page.code}`
  return (
    <header className="ps-head">
      {byPage ? (
        <Link to={to!} className="ps-head-mark" aria-label={page.name}>
          <PageMark kind={page.kind} name={page.name} url={page.avatarUrl} size={44} />
        </Link>
      ) : (
        <span className="ps-head-mark">
          <AuthorMark name={post.authorName} />
        </span>
      )}
      <div className="ps-head-text">
        <strong>
          {byPage ? (
            <Link to={to!}>
              <OfficialName name={page.name} official={page.represented} />
            </Link>
          ) : (
            <span>{post.authorName}</span>
          )}
          {!post.asPage && page && !onPage && (
            <>
              <StreamIcon name="chevronRight" size={14} />
              <Link to={to!}>{page.name}</Link>
            </>
          )}
        </strong>
        <span className="ps-head-meta">
          {!post.asPage ? (
            <span>{text("Thành viên cộng đồng", "Community member")}</span>
          ) : (
            page && <span>{text(profileKindLabels[page.kind], profileKindEnglish[page.kind])}</span>
          )}
          {(!post.asPage || page) && <span aria-hidden="true">·</span>}
          <TimeAgo value={post.createdAt} />
          {post.pinned && (
            <>
              <span aria-hidden="true">·</span>
              <span className="ps-head-pinned">
                <StreamIcon name="pin" size={13} />
                {text("Đã ghim", "Pinned")}
              </span>
            </>
          )}
        </span>
      </div>
      {byPage && following && !following.has(page.id) && (
        <button
          className="cp-follow-chip"
          disabled={follow.isPending}
          onClick={() => follow.mutate({ pageId: page.id, following: true })}
          aria-label={text(`Theo dõi ${page.name}`, `Follow ${page.name}`)}
        >
          <StreamIcon name="plus" size={14} />
          {text("Theo dõi", "Follow")}
        </button>
      )}
      {menu}
    </header>
  )
}
