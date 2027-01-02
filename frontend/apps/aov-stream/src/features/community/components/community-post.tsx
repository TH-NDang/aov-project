import { useCallback, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { CommunityPost, PageCard, PageRole, PostTranslation, Reaction } from "@aov/community-contracts"
import { reactionLabels } from "@aov/community-contracts/reactions"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/public-overlay"
import { ReferenceText } from "../../../components/reference-text"
import { Stage } from "../../../components/stage"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { StreamShareButton, streamLink } from "../../../components/stream-share-button"
import { communityApi } from "../../../lib/community-api"
import { refreshPostLists } from "../../../lib/community-keys"
import { focusesFoldedLink } from "../../../lib/folded-text"
import { useSignedInAction } from "../../../components/community-signin"
import { postForm } from "../model/post-form"
import { postLink } from "../model/post-link"
import { replacesWords } from "../model/post-translation"
import { reactionState, withReaction, type ReactionState } from "../model/reactions"
import { CollectionPicker } from "./collection-picker"
import { ReactionLabel, ReactionPicker, ReactionSummary } from "./reaction-picker"
import { PostImages, PostVideo } from "./post-media"
import { PostCommentsSheet } from "./post-comments-sheet"
import { CommentBox, PostComments, type ReplyTarget, type SentComment } from "./post-comments"
import { PostAbout } from "./post-about"
import { PostHead } from "./post-head"
import { usePostReading } from "./use-post-reading"
import { PostDetail } from "./post-detail"
import { PostDraftActions, PostEditForm, PostReportForm } from "./post-forms"
import { PostImageNotes, PostTranslationBar, usePostTranslationState } from "./post-translation"
import "./community-post.css"

/**
 * One post with its likes, comments and actions, read from the top: who wrote it and when, the headline, the words, then
 * the video or pictures. What it carries decides the rest of its look (`postForm`). `page` is the page the post is on,
 * missing while the list still reads it; `onPage` says the list is that page's own. `following` is null for
 * signed-out viewers, who see no follow buttons; their likes, comments and reports open the sign-in prompt instead.
 * On a phone a list passes `opens`: a tap on the words, the pictures or the comments opens the post on its own page,
 * where it is drawn with `detail`, the way back, and its menu moves from the head to the page's bar. `besides` is the
 * subject a list of posts about one thing stands on (`kind:id`): its chip would repeat on every post. `lead` sets a
 * post apart on a block of its own in the feed, whose other posts stand on the page with a line between them. A post the
 * reader came to by itself is `opened`, as one with `detail` is, and counts as read at once (use-post-reading.ts).
 */
/** What in a post does something of its own when tapped, so a tap there does not open the post. */
const INTERACTIVE = "a, button, input, textarea, select, label, iframe, [role='button'], [role='menuitem']"

export function PostCard({
  post,
  role,
  page,
  onPage = false,
  following = null,
  opens,
  detail,
  besides,
  lead = false,
  opened = false,
}: {
  post: CommunityPost
  role: PageRole | ""
  page?: PageCard | null
  onPage?: boolean
  following?: Set<string> | null
  opens?: () => void
  detail?: () => void
  besides?: string
  lead?: boolean
  opened?: boolean
}) {
  const signedIn = useSignedInAction()
  const client = useQueryClient()
  const { text, languageTag } = useStreamLocale()
  const translation = usePostTranslationState(post)
  const { read, views, watch: watchReading } = usePostReading(post, opened || !!detail)
  const { watch: watchTranslation } = translation
  const watch = useCallback(
    (element: HTMLElement | null) => {
      watchTranslation(element)
      watchReading(element)
    },
    [watchTranslation, watchReading],
  )
  const [commenting, setCommenting] = useState(false)
  // On the post's own page: the comment that just went out, to bring into view, the reply being written, and the box at
  // the foot, which the list and the box share.
  const [sent, setSent] = useState<SentComment | null>(null)
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const [editing, setEditing] = useState(false)
  const [gathering, setGathering] = useState(false)
  // The report being written; the counter starts a fresh form each time a report is asked for.
  const [reporting, setReporting] = useState<{ commentId?: string; at: number } | null>(null)
  // A reaction shown before the feed refetches; a newer `post` from the server replaces it.
  const [liking, setLiking] = useState<({ source: CommunityPost } & ReactionState) | null>(null)
  const shown = liking?.source === post ? liking : reactionState(post)
  const like = useMutation({
    mutationFn: (next: Reaction | null) => communityApi.reactToPost(post.id, next),
    onMutate: (next) => {
      const previous = liking
      setLiking({ source: post, ...withReaction(shown, next) })
      return previous
    },
    onSuccess: (result) => setLiking({ source: post, ...reactionState(result) }),
    onError: (_error, _next, previous) => setLiking(previous ?? null),
  })
  const hide = useMutation({
    mutationFn: () => communityApi.moderate(post.pageId!, { postId: post.id, hidden: post.status !== "HIDDEN" }),
    onSuccess: () => refreshPostLists(client),
  })
  const pin = useMutation({
    mutationFn: () => communityApi.pin(post.pageId!, post.id, !post.pinned),
    onSuccess: () => refreshPostLists(client),
  })
  const canEdit = post.status !== "HIDDEN" && (post.own || (post.asPage && ["OWNER", "EDITOR"].includes(role)))
  // A collection holds what its owner wrote as themselves (ADR-107).
  const canGather = post.own && !post.pageId && post.status !== "HIDDEN"
  const canPin = post.asPage && post.status === "PUBLISHED" && ["OWNER", "EDITOR"].includes(role)
  const canModerate = post.status !== "DRAFT" && ["OWNER", "MODERATOR"].includes(role)
  const published = post.status === "PUBLISHED"
  const form = postForm(post)
  const startReport = (commentId?: string) =>
    signedIn(
      text(
        "Đăng nhập để báo cáo nội dung không phù hợp với đội ngũ kiểm duyệt.",
        "Sign in to report inappropriate content to the moderation team.",
      ),
      () => setReporting({ commentId, at: Date.now() }),
    )
  const error = pin.error || hide.error || like.error
  const menu = (published || canEdit || canModerate) && (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="ps-action ps-more" aria-label={text("Thao tác với bài viết", "Post actions")}>
          <StreamIcon name="more" size={20} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="hub-popover hub-post-menu"
        drawerTitle={text("Tùy chọn bài viết", "Post options")}
      >
        {canEdit && (
          <DropdownMenuItem className="hub-menu-item" onSelect={() => setEditing(true)}>
            <StreamIcon name="edit" size={16} />
            {text("Chỉnh sửa", "Edit")}
          </DropdownMenuItem>
        )}
        {canGather && (
          <DropdownMenuItem className="hub-menu-item" onSelect={() => setGathering(true)}>
            <StreamIcon name="layers" size={16} />
            {text("Thêm vào bộ sưu tập", "Add to a collection")}
          </DropdownMenuItem>
        )}
        {canPin && (
          <DropdownMenuItem className="hub-menu-item" disabled={pin.isPending} onSelect={() => pin.mutate()}>
            <StreamIcon name="pin" size={16} />
            {post.pinned ? text("Bỏ ghim", "Unpin") : text("Ghim lên đầu trang", "Pin to the top of the page")}
          </DropdownMenuItem>
        )}
        {translation.offer && !translation.shown && !translation.loading && (
          <DropdownMenuItem className="hub-menu-item" onSelect={translation.translate}>
            <StreamIcon name="globe" size={16} />
            {translation.offer === "images"
              ? text("Dịch chữ trong ảnh", "Translate image text")
              : text("Dịch bài viết", "Translate post")}
          </DropdownMenuItem>
        )}
        {published && (
          <DropdownMenuItem className="hub-menu-item" onSelect={() => startReport()}>
            <StreamIcon name="flag" size={16} />
            {text("Báo cáo bài viết", "Report post")}
          </DropdownMenuItem>
        )}
        {canModerate && (
          <DropdownMenuItem className="hub-menu-item" disabled={hide.isPending} onSelect={() => hide.mutate()}>
            <StreamIcon name={post.status === "HIDDEN" ? "eye" : "eyeOff"} size={16} />
            {post.status === "HIDDEN"
              ? text("Khôi phục hiển thị", "Restore visibility")
              : text("Ẩn bài viết", "Hide post")}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
  const card = (
    <article
      className="ps-post"
      data-form={form}
      data-detail={detail ? "" : undefined}
      data-lead={lead || undefined}
      data-opens={opens ? "" : undefined}
      ref={watch}
      // On a phone a tap anywhere in the post opens its page, except on what does something of its own. A sheet or
      // menu the post opened is drawn elsewhere in the page; its taps reach here through React and are left alone.
      onClick={
        opens &&
        ((event) => {
          const target = event.target as Element
          if (event.currentTarget.contains(target) && !target.closest(INTERACTIVE)) opens()
        })
      }
    >
      <PostHead
        post={post}
        page={page}
        onPage={onPage}
        following={following}
        menu={!opens && !detail && menu}
        detail={!!detail}
        views={views}
      />
      <div className="ps-main">
        {!published && (
          <span className="cp-badge" data-status={post.status}>
            {post.status === "HIDDEN" ? text("Đã ẩn", "Hidden") : text("Bản nháp", "Draft")}
          </span>
        )}
        <PostContent
          post={post}
          page={page}
          translation={editing ? null : translation.shown}
          bar={!editing && <PostTranslationBar state={translation} post={post} />}
          opens={opens}
          whole={!!detail}
          onRead={read}
        />
        {!editing && <PostAbout subjects={post.subjects} besides={besides} />}
        {editing && <PostEditForm post={post} onClose={() => setEditing(false)} />}
        {!editing && post.status === "DRAFT" && canEdit && (
          <PostDraftActions post={post} onEdit={() => setEditing(true)} />
        )}
        {post.status !== "DRAFT" && (
          <div className="ps-actions">
            {published && <ReactionSummary state={shown} className="ps-reactions" />}
            {published && (
              <ReactionPicker
                current={shown.reaction}
                align="end"
                className="ps-action ps-like"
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
                <ReactionLabel current={shown.reaction} icon={<StreamIcon name="thumb" size={20} />} />
              </ReactionPicker>
            )}
            <button
              className="ps-action"
              aria-haspopup="dialog"
              aria-label={text(
                `Bình luận · ${post.comments.toLocaleString(languageTag)}`,
                `${post.comments.toLocaleString(languageTag)} ${post.comments === 1 ? "comment" : "comments"}`,
              )}
              disabled={!published}
              onClick={() => {
                if (detail) return box.current?.querySelector("textarea")?.focus()
                setCommenting(true)
                read()
              }}
            >
              <StreamIcon name="message" size={20} />
              {post.comments > 0 && <span>{post.comments.toLocaleString(languageTag)}</span>}
            </button>
            {published && (
              <StreamShareButton
                className="ps-action"
                size={20}
                link={() => postLink(post, streamLink(`/posts/${post.id}`))}
              />
            )}
          </div>
        )}
        {error && (
          <p className="cp-error" role="alert">
            {error.message}
          </p>
        )}
        {reporting && (
          <PostReportForm
            key={reporting.at}
            post={post}
            commentId={reporting.commentId}
            onClose={() => setReporting(null)}
          />
        )}
        {detail && (
          <>
            <h2 className="ps-detail-heading">
              {text("Bình luận", "Comments")}
              {post.comments > 0 && <span>{post.comments.toLocaleString(languageTag)}</span>}
            </h2>
            <PostComments
              post={post}
              page={page}
              role={role}
              onReport={startReport}
              box={false}
              reveal={sent}
              replyTo={replyTo}
              onReply={setReplyTo}
            />
          </>
        )}
        {canGather && <CollectionPicker post={post} open={gathering} onClose={() => setGathering(false)} />}
        <PostCommentsSheet
          open={commenting}
          onOpenChange={setCommenting}
          post={post}
          page={page}
          role={role}
          onReport={(commentId) => {
            setCommenting(false)
            startReport(commentId)
          }}
        />
      </div>
    </article>
  )
  return detail ? (
    <PostDetail
      menu={menu}
      back={detail}
      footer={
        <div ref={box}>
          <CommentBox
            post={post}
            role={role}
            replyTo={replyTo}
            onCancelReply={() => setReplyTo(null)}
            onSent={(id) => {
              setReplyTo(null)
              setSent({ id, at: Date.now() })
            }}
          />
        </div>
      }
    >
      {card}
    </PostDetail>
  ) : (
    card
  )
}

/**
 * What the post says: the headline and the words, the line about their translation (`bar`), then the video or the
 * pictures. News stands on the page's stage, its picture at the foot. A `translation` replaces the words and adds what
 * the pictures say under them. `opens` and `whole` are the post's way to its own page and that page (PostCard);
 * `onRead` hears of the reader opening what is folded, the pictures or the video in place.
 */
function PostContent({
  post,
  page,
  translation,
  bar,
  opens,
  whole,
  onRead,
}: {
  post: CommunityPost
  page?: PageCard | null
  translation: PostTranslation | null
  bar: ReactNode
  opens?: () => void
  whole: boolean
  onRead: () => void
}) {
  const { text, languageTag } = useStreamLocale()
  const news = postForm(post) === "news"
  const replaced = translation && replacesWords(translation, post) ? translation : null
  const lang = replaced ? languageTag : undefined
  const shownTitle = replaced ? (replaced.title ?? post.title) : post.title
  const shownBody = replaced ? replaced.body : post.body
  const images = post.imageUrls || []
  const media = (
    <>
      {post.videoUrl && (
        <PostVideo
          url={post.videoUrl}
          title={post.title || text(`Video của ${post.authorName}`, `Video by ${post.authorName}`)}
          onPlay={onRead}
        />
      )}
      <PostImages urls={images} alt={post.title || post.authorName} all={whole} onOpen={opens} onView={onRead} />
      {translation && <PostImageNotes translation={translation} count={Math.min(images.length, 4)} />}
    </>
  )
  const words = (shownTitle || shownBody) && (
    <PostWords title={shownTitle} body={shownBody} lang={lang} whole={whole} onOpen={opens} onUnfold={onRead} />
  )
  if (news)
    return (
      <>
        <Stage tint={page?.name ?? post.authorName} lights={[{ src: page?.avatarUrl, at: "left" }]} className="ps-news">
          <div className="ps-news-words">{words}</div>
          {media}
        </Stage>
        {bar}
      </>
    )
  return (
    <>
      {words}
      {bar}
      {media}
    </>
  )
}

/**
 * The headline and the words of a post, two lines of each until the reader asks for the rest, by "Show more" or a tap
 * on them; "Show more" shows only when either runs past its two lines. The words also open for a keyboard that reaches
 * a hidden link. `onOpen` takes the reader to the post's own page instead; there the words are `whole`. `onUnfold`
 * hears of the rest being opened.
 */
function PostWords({
  title,
  body,
  lang,
  whole,
  onOpen,
  onUnfold,
}: {
  title?: string | null
  body: string
  lang?: string
  whole: boolean
  onOpen?: () => void
  onUnfold: () => void
}) {
  const { text } = useStreamLocale()
  const [unfolded, setOpen] = useState(false)
  const unfold = () => {
    setOpen(true)
    onUnfold()
  }
  const open = whole || unfolded
  const [overflows, setOverflows] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const words = useRef<HTMLParagraphElement>(null)
  // Measured where they are drawn: how much fits in two lines depends on the width and the font.
  useLayoutEffect(() => {
    const shown = [heading.current, words.current].flatMap((element) => (element ? [element as HTMLElement] : []))
    if (open || !shown.length || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(() =>
      setOverflows(shown.some((element) => element.scrollHeight > element.clientHeight + 1)),
    )
    shown.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [title, body, open])
  // Folded words open in place with a tap; on a phone the post itself takes the tap and opens its page.
  const opens = !whole && !onOpen && !open && overflows
  // A tap on the folded words opens them, as "Show more" does; a name inside still opens its own page.
  const tap = (event: MouseEvent) => {
    if (opens && !(event.target as Element).closest("a, button")) (onOpen ?? unfold)()
  }
  return (
    <>
      {title && (
        <h3
          ref={heading}
          className="ps-title"
          lang={lang}
          data-folded={!open || undefined}
          data-opens={opens || undefined}
          onClick={tap}
        >
          {title}
        </h3>
      )}
      {body && (
        <p
          ref={words}
          className="cp-prose ps-body"
          lang={lang}
          data-folded={!open || undefined}
          data-opens={opens || undefined}
          onFocus={(event) => {
            if (focusesFoldedLink(event)) unfold()
          }}
          onClick={tap}
        >
          <ReferenceText text={body} />
        </p>
      )}
      {!whole && (overflows || open) && (
        <button
          className="cp-text-button ps-fold"
          aria-expanded={open}
          onClick={() => (open ? setOpen(false) : (onOpen ?? unfold)())}
        >
          {open ? text("Thu gọn", "Show less") : text("Xem thêm", "Show more")}
        </button>
      )}
    </>
  )
}
