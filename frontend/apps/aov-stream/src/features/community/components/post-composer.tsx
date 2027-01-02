import { useEffect, useMemo, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { postKindLabels, type PostKind } from "@aov/community-contracts"
import { MentionInput } from "@aov/ui/components/mention-input"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamIcon, type StreamIconName } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { refreshPostLists } from "../../../lib/community-keys"
import { useCommunitySession } from "../../../lib/stream-auth"
import { useReferenceSet } from "../../../lib/use-references"
import { canBeSubject, withMarked } from "../model/post-subjects"
import { PostCollection } from "./post-collection"
import { AuthorMark } from "./post-comments"
import { SubjectPicker } from "./subject-picker"
import { Tip } from "../../../components/stream-tip"
import "./post-composer.css"

/** The English name of each post kind; `postKindLabels` holds the Vietnamese one. */
const postKindEnglish: Record<PostKind, string> = { TEXT: "Post", NEWS: "News", VIDEO: "Video" }
const kindIcons: Record<PostKind, StreamIconName> = { TEXT: "edit", NEWS: "news", VIDEO: "play" }
const kinds = Object.keys(postKindLabels) as PostKind[]

/** Images a post carries at most. */
const IMAGES = 4

/** Image links typed one per line. */
const imageLines = (value: string) =>
  value
    .split(/\s+/)
    .map((line) => line.trim())
    .filter(Boolean)

/** The page a post speaks for, when it is written there by its owner or an editor. */
export type ComposerPage = { id: string; name: string }

/** How long the page stays still before the tucked pen slides back. */
const SETTLE_MS = 450

/** True while the page scrolls and a moment after, so a floating button can step aside and come back. */
function useScrolling() {
  const [scrolling, setScrolling] = useState(false)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const onScroll = () => {
      setScrolling(true)
      clearTimeout(timer)
      timer = setTimeout(() => setScrolling(false), SETTLE_MS)
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      window.removeEventListener("scroll", onScroll)
      clearTimeout(timer)
    }
  }, [])
  return scrolling
}

/**
 * The place to write a post, shown only where the reader may write: their own member page, or a page they own or edit.
 * On a computer it is one line that opens into the form of the kind asked for. With `page` the post speaks for that
 * page; without, it is the reader's own and belongs to no page. On a phone it is a pen floating at the lower right,
 * tucked into the edge while the page scrolls and back once it stops; it opens the form on a sheet from the bottom,
 * with room to write and the buttons to post always in reach.
 */
export function PostComposer({ page }: { page?: ComposerPage }) {
  const { text } = useStreamLocale()
  const session = useCommunitySession()
  const [kind, setKind] = useState<PostKind | null>(null)
  const compact = usePageLayout() === "compact"
  const scrolling = useScrolling()
  const form = (sheet: boolean) =>
    kind && <ComposerForm kind={kind} setKind={setKind} page={page} sheet={sheet} close={() => setKind(null)} />
  if (compact)
    return (
      <section aria-label={text("Viết bài mới", "Write a new post")}>
        <Tip
          label={
            page ? text(`Đăng với tư cách ${page.name}`, `Post as ${page.name}`) : text("Viết bài", "Write a post")
          }
        >
          <button
            type="button"
            className="pw-fab"
            data-tucked={(scrolling && kind == null) || undefined}
            aria-label={
              page ? text(`Đăng với tư cách ${page.name}`, `Post as ${page.name}`) : text("Viết bài", "Write a post")
            }
            onClick={() => setKind("TEXT")}
          >
            <StreamIcon name="edit" size={24} />
          </button>
        </Tip>
        <PublicDrawer open={kind != null} onOpenChange={(open) => !open && setKind(null)}>
          <PublicDrawerContent
            className="pw-sheet"
            title={
              page ? text(`Đăng với tư cách ${page.name}`, `Post as ${page.name}`) : text("Viết bài", "Write a post")
            }
            aria-describedby={undefined}
          >
            {form(true)}
          </PublicDrawerContent>
        </PublicDrawer>
      </section>
    )
  return (
    <section className="pw" data-open={kind != null || undefined} aria-label={text("Viết bài mới", "Write a new post")}>
      <span className="pw-self">
        <AuthorMark name={page?.name ?? session.name} />
      </span>
      {kind ? (
        form(false)
      ) : (
        <div className="pw-line">
          <button type="button" className="pw-prompt" onClick={() => setKind("TEXT")}>
            {page
              ? text(`Đăng với tư cách ${page.name}…`, `Post as ${page.name}…`)
              : text("Bạn đang nghĩ gì?", "What's on your mind?")}
          </button>
          {kinds
            .filter((value) => value !== "TEXT")
            .map((value) => (
              <button key={value} type="button" className="pw-kind" onClick={() => setKind(value)}>
                <StreamIcon name={kindIcons[value]} size={18} />
                {text(postKindLabels[value], postKindEnglish[value])}
              </button>
            ))}
        </div>
      )}
    </section>
  )
}

function ComposerForm({
  kind,
  setKind,
  page,
  sheet,
  close,
}: {
  kind: PostKind
  setKind: (kind: PostKind) => void
  page?: ComposerPage
  /** On the phone's sheet, which closes by itself. */
  sheet: boolean
  close: () => void
}) {
  const { text, languageTag } = useStreamLocale()
  const client = useQueryClient()
  const [body, setBody] = useState("")
  const [title, setTitle] = useState("")
  const [videoUrl, setVideoUrl] = useState("")
  const [images, setImages] = useState("")
  const [subjects, setSubjects] = useState<string[]>([])
  const [collection, setCollection] = useState("")
  const names = useReferenceSet(true)
  const named = useMemo(() => names?.entities.filter(canBeSubject), [names])
  const imageUrls = imageLines(images)
  const ready =
    (kind === "VIDEO" ? !!videoUrl.trim() : !!body.trim()) &&
    (kind !== "NEWS" || !!title.trim()) &&
    imageUrls.length <= IMAGES
  const write = useMutation({
    mutationFn: async (publish: boolean) => {
      const post = {
        kind,
        title: kind === "NEWS" ? title : null,
        body,
        videoUrl: kind === "VIDEO" ? videoUrl : null,
        imageUrls,
        publish,
        subjects,
      }
      if (page) await communityApi.writePost(page.id, post)
      else {
        const { id } = await communityApi.writeOwnPost(post)
        // The post is out by now: a collection that does not take it is told apart, never as a post that failed.
        if (collection)
          return communityApi.addToCollection(collection, { postId: id }).then(
            () => true,
            () => false,
          )
      }
      return true
    },
    onSuccess: async (gathered) => {
      if (gathered) close()
      await refreshPostLists(client)
    },
  })
  if (write.data === false)
    return (
      <p className="pw-collection-missed" role="alert">
        {write.variables
          ? text("Bài đã đăng, nhưng chưa vào được bộ sưu tập.", "Posted, but it did not reach the collection.")
          : text("Đã lưu nháp, nhưng chưa vào được bộ sưu tập.", "Draft saved, but it did not reach the collection.")}
        <button type="button" className="cp-button" onClick={close}>
          {text("Đóng", "Close")}
        </button>
      </p>
    )
  return (
    <form
      className="pw-form"
      data-sheet={sheet || undefined}
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) write.mutate(true)
      }}
    >
      <div className="pw-kinds" role="group" aria-label={text("Dạng bài viết", "Post type")}>
        {kinds.map((value) => (
          <button
            key={value}
            type="button"
            className="pw-kind"
            aria-pressed={kind === value}
            onClick={() => setKind(value)}
          >
            <StreamIcon name={kindIcons[value]} size={18} />
            {text(postKindLabels[value], postKindEnglish[value])}
          </button>
        ))}
        {!sheet && (
          <button type="button" className="hub-icon-button pw-close" aria-label={text("Đóng", "Close")} onClick={close}>
            <StreamIcon name="close" size={18} />
          </button>
        )}
      </div>
      {kind === "NEWS" && (
        <label>
          <span className="sr-only">{text("Tiêu đề tin", "News title")}</span>
          <input
            required
            autoFocus
            className="pw-title"
            maxLength={200}
            value={title}
            placeholder={text("Tiêu đề tin", "News title")}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
      )}
      {kind === "VIDEO" && (
        <label>
          <span className="sr-only">{text("Đường dẫn video", "Video link")}</span>
          <input
            required
            autoFocus
            type="url"
            maxLength={2000}
            value={videoUrl}
            onChange={(event) => setVideoUrl(event.target.value)}
            placeholder={text("Link YouTube, Facebook hoặc TikTok", "YouTube, Facebook or TikTok link")}
          />
        </label>
      )}
      <MentionInput
        label={text("Nội dung bài viết", "Post content")}
        className="pw-body-field"
        inputClassName="pw-body"
        value={body}
        onChange={(next) => {
          setSubjects((current) => withMarked(current, body, next))
          setBody(next)
        }}
        locale={languageTag}
        entities={named}
        index={names?.index}
        required={kind !== "VIDEO"}
        maxLength={20000}
        placeholder={
          kind === "VIDEO"
            ? text("Mô tả (không bắt buộc)", "Description (optional)")
            : kind === "NEWS"
              ? text("Nội dung tin", "News content")
              : page
                ? text(
                    `Tin mới của ${page.name}… Gõ @ để gắn tướng, đội, giải`,
                    `News from ${page.name}… Type @ to tag`,
                  )
                : text("Chia sẻ suy nghĩ của bạn… Gõ @ để gắn tướng, đội, giải", "Share your thoughts… Type @ to tag")
        }
      />
      {imageUrls.length > 0 && imageUrls.length <= IMAGES && (
        <div className="pw-images" aria-hidden="true">
          {imageUrls.map((url, index) => (
            <img key={`${url}-${index}`} src={url} alt="" />
          ))}
        </div>
      )}
      <details className="pw-image-links">
        <summary>{text(`Thêm ảnh bằng đường dẫn (tối đa ${IMAGES})`, `Add images by link (up to ${IMAGES})`)}</summary>
        <label>
          <span className="sr-only">{text("Đường dẫn ảnh", "Image links")}</span>
          <textarea
            rows={2}
            value={images}
            onChange={(event) => setImages(event.target.value)}
            placeholder={text("Mỗi dòng một đường dẫn ảnh https://…", "One image link per line https://…")}
            aria-invalid={imageUrls.length > IMAGES || undefined}
          />
        </label>
        {imageUrls.length > IMAGES && (
          <p className="cp-field-error">
            {text(`Chỉ đính kèm được tối đa ${IMAGES} ảnh.`, `Only up to ${IMAGES} images can be attached.`)}
          </p>
        )}
      </details>
      <SubjectPicker value={subjects} onChange={setSubjects} text={`${title}\n${body}`} />
      <div className="pw-actions">
        {!page && <PostCollection value={collection} onChange={setCollection} />}
        <div className="pw-send">
          <button
            type="button"
            className="cp-button"
            disabled={write.isPending || !ready}
            onClick={() => write.mutate(false)}
          >
            {text("Lưu nháp", "Save draft")}
          </button>
          <button className="cp-button cp-primary" disabled={write.isPending || !ready}>
            <StreamIcon name="send" size={16} />
            {text("Đăng bài", "Post")}
          </button>
        </div>
      </div>
      {write.isError && (
        <p role="alert" className="cp-field-error">
          {write.error.message}
        </p>
      )}
    </form>
  )
}
