import type { CSSProperties } from "react"
import { Link, useParams } from "react-router"
import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import type { CommunityMember } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { StreamHead } from "../../../components/stream-head"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { StreamShell } from "../../../components/stream-shell"
import { hueOf, regionName } from "../../../components/community-ui"
import { RegionMark } from "../../../components/region-mark"
import { ApiError } from "../../../lib/api-client"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { useFollowedIds } from "../../../lib/community-queries"
import { useCommunitySession } from "../../../lib/stream-auth"
import { initials } from "../../../lib/profile-model"
import { PostCard } from "../components/community-post"
import { PostComposer } from "../components/post-composer"
import { usePostDetail } from "../components/post-detail"
import "../components/community.css"
import "./community-member.css"

const missing = (error: Error) => error instanceof ApiError && error.status === 404

/**
 * A community member's page (spec 04, member pages): who they are as their writing names them, since when they write,
 * and the posts they published as themselves on any page. A page its member hides, or an id that names nobody, reads
 * as missing. Search engines are asked not to index it.
 */
export function CommunityMemberPage() {
  const { id = "" } = useParams()
  const { text } = useStreamLocale()
  const member = useQuery({
    queryKey: communityKeys.member(id),
    queryFn: () => communityApi.member(id),
    retry: (count, error) => !missing(error) && count < 2,
  })
  const name = member.data?.name
  return (
    <StreamShell>
      <StreamHead
        title={name ? `${name} — AOV Stream` : text("Thành viên — AOV Stream", "Member — AOV Stream")}
        noindex
      />
      <div className="cp-container">
        <div className="cp-member-page">
          {member.isPending ? (
            <div className="hub-skeleton cp-member-skeleton" role="status" aria-label={text("Đang tải", "Loading")} />
          ) : member.isError ? (
            <section className="hub-state" role={missing(member.error) ? undefined : "alert"}>
              {missing(member.error) ? (
                <>
                  <h1>{text("Không xem được trang thành viên này", "This member page is not available")}</h1>
                  <p>
                    {text(
                      "Trang không có hoặc người dùng đã ẩn trang của mình.",
                      "There is no such page, or its member has hidden it.",
                    )}
                  </p>
                </>
              ) : (
                <>
                  <h1>{text("Chưa tải được trang thành viên", "The member page could not be loaded")}</h1>
                  <p>{member.error.message}</p>
                  <button className="cp-button" onClick={() => void member.refetch()}>
                    {text("Thử lại", "Retry")}
                  </button>
                </>
              )}
            </section>
          ) : (
            <>
              <MemberHead member={member.data} />
              <MemberPosts member={member.data} />
            </>
          )}
        </div>
      </div>
    </StreamShell>
  )
}

/**
 * The member's band in their own colour, the large mark over its lower edge, the name, and three small figures: posts,
 * comments and the month they started writing. Their own page says so and points to where it can be hidden.
 */
function MemberHead({ member }: { member: CommunityMember }) {
  const { text, languageTag } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const session = useCommunitySession()
  const own = useQuery({
    queryKey: communityKeys.memberSettings(session.revision),
    queryFn: communityApi.memberSettings,
    enabled: session.status === "authenticated",
    staleTime: 60_000,
  })
  const since = new Intl.DateTimeFormat(languageTag, { month: "numeric", year: "numeric", timeZone }).format(
    new Date(member.activeSince),
  )
  const count = (value: number) => value.toLocaleString(languageTag)
  return (
    <header className="cp-member-head" style={{ "--hub-hue": hueOf(member.name) } as CSSProperties}>
      <div className="cp-member-band" aria-hidden="true" />
      <span className="cp-member-mark" aria-hidden="true">
        {initials(member.name)}
      </span>
      <h1 className="cp-member-name">{member.name}</h1>
      <p className="cp-member-kind">
        {member.region && (
          <>
            <RegionMark code={member.region} size={18} />
            <span>{regionName(member.region, languageTag)}</span>
            <span aria-hidden="true">·</span>
          </>
        )}
        <span>{text("Thành viên cộng đồng", "Community member")}</span>
      </p>
      <dl className="cp-member-facts">
        <div>
          <dt>{text("Bài viết", "Posts")}</dt>
          <dd>{count(member.posts)}</dd>
        </div>
        <div>
          <dt>{text("Bình luận", "Comments")}</dt>
          <dd>{count(member.comments)}</dd>
        </div>
        <div>
          <dt>{text("Hoạt động từ", "Writing since")}</dt>
          <dd>{since}</dd>
        </div>
      </dl>
      {own.data?.id === member.id && (
        <p className="cp-member-own">
          <StreamIcon name="user" size={15} />
          {text("Đây là trang của bạn.", "This is your page.")}{" "}
          <Link to="/account?tab=settings">{text("Ẩn trang trong Cài đặt", "Hide it in Settings")}</Link>
        </p>
      )}
    </header>
  )
}

/**
 * The member's own posts, newest first; signed-in readers see their own likes, and the member reading their own page
 * also sees their drafts and the place to write.
 */
function MemberPosts({ member }: { member: CommunityMember }) {
  const { text } = useStreamLocale()
  const session = useCommunitySession()
  const followedIds = useFollowedIds()
  const signedIn = session.status === "authenticated"
  const posts = useInfiniteQuery({
    queryKey: communityKeys.memberPosts(member.id, signedIn ? session.revision : 0),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => communityApi.memberPosts(member.id, pageParam, signedIn),
    getNextPageParam: nextPageOf,
  })
  const own = useQuery({
    queryKey: communityKeys.memberSettings(session.revision),
    queryFn: communityApi.memberSettings,
    enabled: signedIn,
    staleTime: 60_000,
  })
  const items = posts.data?.pages.flatMap((page) => page.items) || []
  const detail = usePostDetail()
  const opened = detail.openId ? items.find(({ post }) => post.id === detail.openId) : undefined
  return (
    <section className="cp-member-posts" aria-labelledby="member-posts">
      <h2 id="member-posts" className="cp-member-posts-title">
        {text("Bài viết", "Posts")}
      </h2>
      {own.data?.id === member.id && <PostComposer />}
      {posts.isPending ? (
        <div className="ps-list" role="status" aria-label={text("Đang tải bài viết", "Loading posts")}>
          <div className="hub-skeleton ps-skeleton" />
        </div>
      ) : posts.isLoadingError ? (
        <div className="hub-state" role="alert">
          <h3>{text("Chưa tải được bài viết", "The posts could not be loaded")}</h3>
          <button className="cp-button" onClick={() => void posts.refetch()}>
            {text("Thử lại", "Retry")}
          </button>
        </div>
      ) : !items.length ? (
        <div className="hub-state">
          <h3>{text("Chưa có bài viết", "No posts yet")}</h3>
          <p>{text(`${member.name} chưa đăng bài nào.`, `${member.name} has not posted yet.`)}</p>
        </div>
      ) : (
        <div className="ps-list">
          {items.map(({ post, page }) => (
            <PostCard
              key={post.id}
              post={post}
              page={page}
              role=""
              following={followedIds}
              opens={detail.open && (() => detail.open!(post.id))}
            />
          ))}
          {opened && (
            <PostCard post={opened.post} page={opened.page} role="" following={followedIds} detail={detail.back} />
          )}
          <InfiniteScroll
            query={posts}
            label={text("Đang tải thêm bài viết", "Loading more posts")}
            retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
          />
        </div>
      )}
    </section>
  )
}
