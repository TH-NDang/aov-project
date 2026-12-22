import { Link } from "react-router"
import { useInfiniteQuery, type UseInfiniteQueryResult, type InfiniteData } from "@tanstack/react-query"
import type { CommunityMember, FeedPost, MemberComment, PageSlice } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { useStreamLocale } from "../../../components/stream-locale"
import { ReferenceText } from "../../../components/reference-text"
import { regionName, TimeAgo } from "../../../components/community-ui"
import { RegionMark } from "../../../components/region-mark"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { useFollowedIds } from "../../../lib/community-queries"
import { useCommunitySession } from "../../../lib/stream-auth"
import { reactionState } from "../model/reactions"
import { PostCard } from "./community-post"
import { PostComposer } from "./post-composer"
import { usePostDetail } from "./post-detail"
import { AuthorMark } from "./post-comments"
import { ReactionSummary } from "./reaction-picker"
import { Tip } from "../../../components/stream-tip"
import "./member-lists.css"

/** `mine` is whether the reader is looking at their own page. */
type MemberListProps = { member: CommunityMember; mine: boolean }

/** The member's own posts, newest first; the member reading their own page also sees their drafts and the place to write. */
export function MemberPosts({ member, mine }: MemberListProps) {
  const { text } = useStreamLocale()
  const session = useCommunitySession()
  const signedIn = session.status === "authenticated"
  const posts = useInfiniteQuery({
    queryKey: communityKeys.memberPosts(member.id, signedIn ? session.revision : 0),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => communityApi.memberPosts(member.id, pageParam, signedIn),
    getNextPageParam: nextPageOf,
  })
  return (
    <section className="cp-member-list" aria-label={text("Bài viết", "Posts")}>
      {mine && <PostComposer />}
      <FeedList
        query={posts}
        empty={
          mine
            ? text("Bài đầu tiên của bạn sẽ nằm ở đây.", "Your first post will show up here.")
            : text(`${member.name} chưa đăng bài nào.`, `${member.name} has not posted yet.`)
        }
      />
    </section>
  )
}

/** The posts the member reacted to, the latest reaction first; signed-in readers see their own reactions on them. */
export function MemberLikes({ member, mine }: MemberListProps) {
  const { text } = useStreamLocale()
  const session = useCommunitySession()
  const signedIn = session.status === "authenticated"
  const likes = useInfiniteQuery({
    queryKey: communityKeys.memberLikes(member.id, signedIn ? session.revision : 0),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => communityApi.memberLikes(member.id, pageParam, signedIn),
    getNextPageParam: nextPageOf,
  })
  return (
    <section className="cp-member-list" aria-label={text("Yêu thích", "Likes")}>
      <FeedList
        query={likes}
        empty={
          mine
            ? text("Bài bạn thả biểu cảm sẽ nằm ở đây.", "Posts you react to will show up here.")
            : text(`${member.name} chưa thả biểu cảm cho bài nào.`, `${member.name} has not reacted to a post yet.`)
        }
        browse={mine}
      />
    </section>
  )
}

/** A list with nothing in it yet; `browse` leads a member with an empty page of their own to where they can start. */
function NothingYet({ words, browse = false }: { words: string; browse?: boolean }) {
  const { text } = useStreamLocale()
  return (
    <div className="hub-state">
      <p>{words}</p>
      {browse && (
        <Link className="cp-button" to="/">
          {text("Xem bảng tin", "See the feed")}
        </Link>
      )}
    </div>
  )
}

/** Posts as the feed shows them, loaded as the reader scrolls; a phone opens one on its own page. */
function FeedList({
  query,
  empty,
  browse,
}: {
  query: UseInfiniteQueryResult<InfiniteData<PageSlice<FeedPost>>, Error>
  empty: string
  browse?: boolean
}) {
  const { text } = useStreamLocale()
  const followedIds = useFollowedIds()
  const items = query.data?.pages.flatMap((page) => page.items) || []
  const detail = usePostDetail()
  const opened = detail.openId ? items.find(({ post }) => post.id === detail.openId) : undefined
  if (query.isPending)
    return (
      <div className="ps-list" role="status" aria-label={text("Đang tải bài viết", "Loading posts")}>
        <div className="hub-skeleton ps-skeleton" />
      </div>
    )
  if (query.isLoadingError)
    return (
      <div className="hub-state" role="alert">
        <h3>{text("Chưa tải được bài viết", "The posts could not be loaded")}</h3>
        <button className="cp-button" onClick={() => void query.refetch()}>
          {text("Thử lại", "Retry")}
        </button>
      </div>
    )
  if (!items.length) return <NothingYet words={empty} browse={browse} />
  return (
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
        query={query}
        label={text("Đang tải thêm bài viết", "Loading more posts")}
        retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
      />
    </div>
  )
}

/**
 * The member's comments, newest first: each names the post it is under, which opens that post's own page, then the
 * comment as its bubble with its time and reactions.
 */
export function MemberComments({ member, mine }: MemberListProps) {
  const { text } = useStreamLocale()
  const comments = useInfiniteQuery({
    queryKey: communityKeys.memberComments(member.id),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => communityApi.memberComments(member.id, pageParam),
    getNextPageParam: nextPageOf,
  })
  const items = comments.data?.pages.flatMap((page) => page.items) || []
  return (
    <section className="cp-member-list" aria-label={text("Bình luận", "Comments")}>
      {comments.isPending ? (
        <div
          className="hub-skeleton cp-member-comment-skeleton"
          role="status"
          aria-label={text("Đang tải", "Loading")}
        />
      ) : comments.isLoadingError ? (
        <div className="hub-state" role="alert">
          <h3>{text("Chưa tải được bình luận", "The comments could not be loaded")}</h3>
          <button className="cp-button" onClick={() => void comments.refetch()}>
            {text("Thử lại", "Retry")}
          </button>
        </div>
      ) : !items.length ? (
        <NothingYet
          words={
            mine
              ? text("Bình luận của bạn sẽ nằm ở đây.", "Your comments will show up here.")
              : text(`${member.name} chưa bình luận bài nào.`, `${member.name} has not commented yet.`)
          }
          browse={mine}
        />
      ) : (
        <ol className="cp-member-comments">
          {items.map((item) => (
            <MemberCommentItem key={item.comment.id} item={item} member={member} />
          ))}
        </ol>
      )}
      <InfiniteScroll
        query={comments}
        label={text("Đang tải thêm bình luận", "Loading more comments")}
        retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
      />
    </section>
  )
}

/** One comment of the member: the post it answers, as a line that opens the post, over the comment itself. */
function MemberCommentItem({ item, member }: { item: MemberComment; member: CommunityMember }) {
  const { text, languageTag } = useStreamLocale()
  const { comment, post } = item
  const about = post.title || post.body
  // A page's post is written by the page itself, so its name says it once.
  const where = post.pageName ?? post.authorName
  const region = regionName(member.region, languageTag)
  return (
    <li className="cp-member-comment">
      <Link to={`/posts/${post.id}`} className="cp-member-comment-post">
        <span className="cp-member-comment-where">{text(`Bình luận bài của ${where}`, `On a post by ${where}`)}</span>
        <span className="cp-member-comment-about">{about}</span>
      </Link>
      <div className="cp-member-comment-body">
        <AuthorMark name={member.name} small />
        <div>
          <div className="cp-member-comment-bubble">
            <p className="cp-member-comment-head">
              <strong>{member.name}</strong>
              {region && (
                <Tip label={region}>
                  <span role="img" aria-label={region}>
                    <RegionMark code={member.region} size={14} />
                  </span>
                </Tip>
              )}
            </p>
            <p className="cp-member-comment-text">
              <ReferenceText text={comment.body} />
            </p>
          </div>
          <p className="cp-member-comment-tools">
            <TimeAgo value={comment.createdAt} />
            <ReactionSummary
              state={reactionState({
                liked: !!comment.liked,
                likes: comment.likes ?? 0,
                reaction: comment.reaction,
                reactions: comment.reactions,
              })}
            />
          </p>
        </div>
      </div>
    </li>
  )
}
