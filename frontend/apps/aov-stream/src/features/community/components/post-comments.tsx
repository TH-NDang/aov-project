import { useEffect, useRef, useState, type CSSProperties } from "react"
import { Link } from "react-router"
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import type { CommunityComment, CommunityPost, PageCard, PageRole, Reaction } from "@aov/community-contracts"
import { reactionLabels } from "@aov/community-contracts/reactions"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/public-overlay"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { PageMark } from "../../../components/page-mark"
import { RegionMark } from "../../../components/region-mark"
import { ReferenceText } from "../../../components/reference-text"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { useSignedInAction } from "../../../components/community-signin"
import { hueOf, regionName, TimeAgo } from "../../../components/community-ui"
import { communityApi } from "../../../lib/community-api"
import { communityKeys, refreshPostLists } from "../../../lib/community-keys"
import { useOwnProfile } from "../../../lib/profile-api"
import { useProfileCard } from "../../../lib/profile-cards"
import { initials } from "../../../lib/profile-model"
import { useCommunitySession } from "../../../lib/stream-auth"
import { commentThreads, replyTarget } from "../model/comment-threads"
import { reactionState, withReaction, type ReactionState } from "../model/reactions"
import { ReactionLabel, ReactionPicker, ReactionSummary } from "./reaction-picker"
import { Tip } from "../../../components/stream-tip"
import "./post-comments.css"

/** The comment a reply goes under, and the name of the one being answered. */
export type ReplyTarget = { id: string; name: string }

/** A comment that just went out, to bring into view: its id when the service gave one, and when it went. */
export type SentComment = { id: string | null; at: number }

/**
 * A member who wrote as themselves: the avatar of their profile card (`profileKey`, ADR-042) over the initials of their
 * name in its colour, which show while it loads, when it fails and when they have none. `url` gives the picture
 * directly, such as the reader's own; null draws the initials only.
 */
export function AuthorMark({
  name,
  small = false,
  profileKey,
  url,
}: {
  name: string
  small?: boolean
  profileKey?: string | null
  url?: string | null
}) {
  const card = useProfileCard(url === undefined ? profileKey : null)
  const picture = url === undefined ? (card.data?.avatarUrl ?? null) : url
  const [failed, setFailed] = useState<string | null>(null)
  return (
    <span
      className={small ? "cp-author-mark cp-author-mark-small" : "cp-author-mark"}
      style={{ "--hub-hue": hueOf(name) } as CSSProperties}
      aria-hidden="true"
    >
      {initials(name)}
      {picture && failed !== picture && (
        <img src={picture} alt="" referrerPolicy="no-referrer" onError={() => setFailed(picture)} />
      )}
    </span>
  )
}

/**
 * The comments under a post, loaded as the reader scrolls, each with its answers under it, and the box to add one at
 * their foot. A page that holds the box elsewhere passes `box={false}`, keeps the reply being written itself (`replyTo`,
 * `onReply`) and passes each new comment as `reveal`, which then comes into view. `page` is the page the post is on,
 * whose representatives may answer as it. Moderators of the page can hide a comment; anyone signed in can report one
 * through `onReport`.
 */
export function PostComments({
  post,
  page,
  role,
  onReport,
  box = true,
  reveal: heldReveal,
  replyTo: heldReply,
  onReply,
}: {
  post: CommunityPost
  page?: PageCard | null
  role: PageRole | ""
  onReport: (commentId: string) => void
  box?: boolean
  reveal?: SentComment | null
  replyTo?: ReplyTarget | null
  onReply?: (target: ReplyTarget | null) => void
}) {
  const session = useCommunitySession()
  const client = useQueryClient()
  const { text } = useStreamLocale()
  const member = session.status === "authenticated"
  const [ownReply, setOwnReply] = useState<ReplyTarget | null>(null)
  const replyTo = heldReply !== undefined ? heldReply : ownReply
  const reply = onReply ?? setOwnReply
  const [ownReveal, setOwnReveal] = useState<SentComment | null>(null)
  const reveal = heldReveal !== undefined ? heldReveal : ownReveal
  const list = useRef<HTMLOListElement>(null)
  // The comment just written comes into view above the box it was written in, wherever its thread puts it; without its
  // id, the last thread does.
  useEffect(() => {
    if (!reveal) return
    const shown = reveal.id ? list.current?.querySelector(`[data-comment="${reveal.id}"]`) : null
    ;(shown ?? list.current?.lastElementChild)?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [reveal])
  const comments = useInfiniteQuery({
    queryKey: [...communityKeys.comments(post.id), member ? session.revision : 0],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => communityApi.comments(post.id, pageParam, member),
    getNextPageParam: nextPageOf,
    enabled: post.status === "PUBLISHED",
  })
  const rows = comments.data?.pages.flatMap((part) => part.items) ?? []
  const threads = commentThreads(rows)
  const hide = useMutation({
    mutationFn: (commentId: string) =>
      communityApi.moderate(post.pageId!, { postId: post.id, commentId, hidden: true }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: communityKeys.comments(post.id) })
      await refreshPostLists(client)
    },
  })
  const moderates = ["OWNER", "MODERATOR"].includes(role)
  const item = (comment: CommunityComment) => (
    <CommentItem
      key={comment.id}
      comment={comment}
      page={page}
      moderates={moderates}
      hiding={hide.isPending}
      onHide={() => hide.mutate(comment.id)}
      onReport={() => onReport(comment.id)}
      onReply={() => reply(replyTarget(comment))}
    />
  )
  return (
    <div className="pc">
      {comments.isLoadingError && (
        <p className="cp-error" role="alert">
          {comments.error.message}
        </p>
      )}
      {hide.isError && (
        <p className="cp-error" role="alert">
          {hide.error.message}
        </p>
      )}
      {comments.isLoading && <p className="cp-muted">{text("Đang tải bình luận…", "Loading comments…")}</p>}
      {comments.data && !rows.length && (
        <p className="cp-muted">
          {text(
            "Chưa có bình luận. Hãy là người đầu tiên chia sẻ suy nghĩ.",
            "No comments yet. Be the first to share your thoughts.",
          )}
        </p>
      )}
      {threads.length > 0 && (
        <ol ref={list} className="pc-list">
          {threads.map(({ comment, replies }) => (
            <li key={comment.id} className="pc-thread">
              {item(comment)}
              {replies.length > 0 && (
                <ol
                  className="pc-replies"
                  aria-label={text(`Trả lời ${comment.authorName}`, `Replies to ${comment.authorName}`)}
                >
                  {replies.map(item)}
                </ol>
              )}
            </li>
          ))}
        </ol>
      )}
      <InfiniteScroll
        query={comments}
        label={text("Đang tải thêm bình luận", "Loading more comments")}
        retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
      />
      {box && (
        <div className="pc-foot">
          <CommentBox
            post={post}
            role={role}
            replyTo={replyTo}
            onCancelReply={() => reply(null)}
            onSent={(commentId) => {
              reply(null)
              setOwnReveal({ id: commentId, at: Date.now() })
            }}
          />
        </div>
      )}
    </div>
  )
}

/**
 * One comment: its author's mark, the bubble with the name and the words, and under it the time, "Like", "Reply", the
 * menu and last the faces given to it with their count. The mark and the name open the page a page representative
 * wrote for, or the writer's member page; a writer who hides theirs is not a link. A like shows at once; the answer
 * from the service replaces it. A guest who likes is asked to sign in first.
 */
function CommentItem({
  comment,
  page,
  moderates,
  hiding,
  onHide,
  onReport,
  onReply,
}: {
  comment: CommunityComment
  page?: PageCard | null
  moderates: boolean
  hiding: boolean
  onHide: () => void
  onReport: () => void
  onReply: () => void
}) {
  const { text, languageTag } = useStreamLocale()
  const signedIn = useSignedInAction()
  const [liking, setLiking] = useState<({ source: CommunityComment } & ReactionState) | null>(null)
  const shown =
    liking?.source === comment
      ? liking
      : reactionState({
          liked: !!comment.liked,
          likes: comment.likes ?? 0,
          reaction: comment.reaction,
          reactions: comment.reactions,
        })
  const like = useMutation({
    mutationFn: (next: Reaction | null) => communityApi.reactToComment(comment.id, next),
    onMutate: (next) => {
      const previous = liking
      setLiking({ source: comment, ...withReaction(shown, next) })
      return previous
    },
    onSuccess: (result) => setLiking({ source: comment, ...reactionState(result) }),
    onError: (_error, _next, previous) => setLiking(previous ?? null),
  })
  const to = comment.asPage ? page && `/pages/${page.code}` : comment.authorId && `/members/${comment.authorId}`
  const mark = comment.asPage ? (
    <PageMark
      kind={page?.kind ?? "ORGANIZATION"}
      code={page?.code}
      name={comment.authorName}
      url={page?.avatarUrl}
      size={32}
    />
  ) : (
    <AuthorMark name={comment.authorName} profileKey={comment.authorProfileKey} small />
  )
  return (
    <div className="pc-comment" data-page={comment.asPage || undefined} data-comment={comment.id}>
      {to ? (
        <Link to={to} className="pc-mark" aria-label={comment.authorName}>
          {mark}
        </Link>
      ) : (
        mark
      )}
      <div>
        <div className="pc-bubble">
          <p className="pc-head">
            <strong>{to ? <Link to={to}>{comment.authorName}</Link> : comment.authorName}</strong>
            {comment.authorRegion && (
              <Tip label={regionName(comment.authorRegion, languageTag) ?? undefined}>
                <span className="pc-region">
                  <RegionMark code={comment.authorRegion} size={14} />
                </span>
              </Tip>
            )}
            {comment.asPage && <span className="pc-role">{text("Đại diện trang", "Page representative")}</span>}
          </p>
          <p className="pc-text">
            <ReferenceText text={comment.body} />
          </p>
        </div>
        <p className="pc-tools">
          <TimeAgo value={comment.createdAt} />
          {comment.likes !== undefined && (
            <ReactionPicker
              current={shown.reaction}
              align="start"
              className="pc-act"
              label={
                shown.reaction
                  ? text(
                      `Đã bày tỏ: ${reactionLabels[shown.reaction][0]}. Bấm để bỏ, giữ để đổi`,
                      `Reacted: ${reactionLabels[shown.reaction][1]}. Press to take back, hold to change`,
                    )
                  : text("Thích. Giữ để chọn biểu cảm khác", "Like. Hold for other reactions")
              }
              disabled={like.isPending}
              guard={(run) => signedIn(text("Đăng nhập để bày tỏ cảm xúc.", "Sign in to react."), run)}
              onReact={(next) => like.mutate(next)}
            >
              <ReactionLabel current={shown.reaction} small />
            </ReactionPicker>
          )}
          <button type="button" className="pc-act" onClick={onReply}>
            {text("Trả lời", "Reply")}
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="pc-more" aria-label={text("Thao tác với bình luận", "Comment actions")}>
                <StreamIcon name="more" size={16} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className="hub-popover hub-post-menu"
              drawerTitle={text("Tùy chọn bình luận", "Comment options")}
            >
              <DropdownMenuItem className="hub-menu-item" onSelect={onReport}>
                <StreamIcon name="flag" size={16} />
                {text("Báo cáo bình luận", "Report comment")}
              </DropdownMenuItem>
              {moderates && (
                <DropdownMenuItem className="hub-menu-item" disabled={hiding} onSelect={onHide}>
                  <StreamIcon name="eyeOff" size={16} />
                  {text("Ẩn bình luận", "Hide comment")}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          {comment.likes !== undefined && <ReactionSummary state={shown} className="pc-reactions" limit={2} />}
        </p>
      </div>
    </div>
  )
}

/**
 * The box to write a comment on a post, or a reply to `replyTo`, which it names above the box with a way to drop it.
 * Everyone sees it; a guest who sends is asked to sign in first, with what they wrote kept in the box. A representative
 * of the page may answer as it. `onSent` follows each comment that went out, with its id when the service gives one.
 */
export function CommentBox({
  post,
  role,
  replyTo = null,
  onCancelReply,
  onSent,
}: {
  post: CommunityPost
  role: PageRole | ""
  replyTo?: ReplyTarget | null
  onCancelReply?: () => void
  onSent: (commentId: string | null) => void
}) {
  const session = useCommunitySession()
  const own = useOwnProfile()
  const signedIn = useSignedInAction()
  const client = useQueryClient()
  const { text } = useStreamLocale()
  const [body, setBody] = useState("")
  const [asPage, setAsPage] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  const member = session.status === "authenticated"
  // Asking to reply puts the reader in the box.
  useEffect(() => {
    if (replyTo) field.current?.focus()
  }, [replyTo])
  const reply = useMutation({
    mutationFn: () => communityApi.comment(post.id, { body, asPage, ...(replyTo ? { parentId: replyTo.id } : {}) }),
    onSuccess: async (sent) => {
      setBody("")
      await client.invalidateQueries({ queryKey: communityKeys.comments(post.id) })
      await refreshPostLists(client)
      onSent(sent && typeof sent === "object" && "id" in sent && typeof sent.id === "string" ? sent.id : null)
    },
  })
  return (
    <>
      {replyTo && (
        <p className="pc-replying">
          <span>
            {text("Đang trả lời", "Replying to")} <strong>{replyTo.name}</strong>
          </span>
          <button
            type="button"
            className="cp-text-button"
            aria-label={text("Bỏ trả lời", "Stop replying")}
            onClick={onCancelReply}
          >
            <StreamIcon name="close" size={14} />
          </button>
        </p>
      )}
      <form
        className="pc-reply"
        onSubmit={(event) => {
          event.preventDefault()
          if (!member) return signedIn(text("Đăng nhập để bình luận.", "Sign in to comment."), () => undefined)
          if (body.trim()) reply.mutate()
        }}
      >
        <span className="pc-self">
          {member ? (
            <AuthorMark name={session.name} url={own.data?.avatarUrl ?? null} small />
          ) : (
            <span className="pc-guest" aria-hidden="true">
              <StreamIcon name="user" size={16} />
            </span>
          )}
        </span>
        <label className="pc-field">
          <span className="sr-only">{text("Bình luận của bạn", "Your comment")}</span>
          <textarea
            ref={field}
            rows={1}
            maxLength={4000}
            placeholder={
              replyTo
                ? text(`Trả lời ${replyTo.name}…`, `Reply to ${replyTo.name}…`)
                : text("Viết bình luận…", "Write a comment…")
            }
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
        </label>
        <Tip label={text("Gửi bình luận", "Send comment")}>
          <button
            className="pc-send"
            aria-label={text("Gửi bình luận", "Send comment")}
            disabled={member && (reply.isPending || !body.trim())}
          >
            <StreamIcon name="send" size={18} />
          </button>
        </Tip>
        {member && role && (
          <label className="cp-check pc-as">
            <input type="checkbox" checked={asPage} onChange={(event) => setAsPage(event.target.checked)} />
            {text("Trả lời với tư cách trang", "Reply as the page")}
          </label>
        )}
      </form>
      {reply.isError && (
        <p className="cp-error" role="alert">
          {reply.error.message}
        </p>
      )}
    </>
  )
}
