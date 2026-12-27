import { useMemo, useState, type ReactNode } from "react"
import { Clock3, ExternalLink, Eye, EyeOff, FileText, MessageCircle, ThumbsUp, UserRound } from "lucide-react"
import type { FeedPost } from "@aov/community-contracts"
import { Badge } from "@aov/ui/components/badge"
import { Button } from "@aov/ui/components/button"
import { LocalTime } from "@aov/ui/components/local-time"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { referenceInputPlainText } from "@aov/ui/lib/reference-input-dom"
import { readVideoLink } from "@aov/ui/lib/video-playback"
import { ImagePreview } from "@/components/image-preview"
import { QueueFoot } from "@/components/work-queue/queue-foot"
import { VideoStill } from "@/features/videos/video-still"
import { formatNumber } from "@/lib/text"
import { publicSite } from "../api/page-api"
import type { PostNames } from "../components/use-post-names"
import { LinkedText } from "../components/linked-text"
import { postName, suggestedSubjects } from "../model/post-desk-model"
import { SubjectTags } from "./subject-tags"
import "./post-detail.css"

const WHEN: Intl.DateTimeFormatOptions = { dateStyle: "short", timeStyle: "short" }
const ICON = "size-3.5"

/**
 * The open post with what it is about above its words. Among the posts that still need a subject the choice is made first
 * and Enter saves it; elsewhere a choice is saved at once.
 */
export function PostDetail({
  item: { post, page },
  names,
  tagging,
  canWrite,
  canPublish,
  figures,
  onSubjects,
  onHidden,
}: {
  item: FeedPost
  names: PostNames
  /** The list holds the posts that still need a subject. */
  tagging: boolean
  canWrite: boolean
  canPublish: boolean
  /** How much the post was read and liked, day by day, in place of the two numbers. */
  figures?: ReactNode
  onSubjects: (subjects: string[]) => void
  onHidden: (hidden: boolean) => void
}) {
  const [picked, setPicked] = useState<string[] | null>(null)
  const suggested = useMemo(() => suggestedSubjects(post, names.references), [post, names.references])
  const chosen = tagging ? (picked ?? suggested.taken) : (post.subjects ?? [])
  const hidden = post.status === "HIDDEN"
  const video = post.videoUrl ? readVideoLink(post.videoUrl) : null
  const title = postName(post)
  const images = post.imageUrls ?? []
  const hide = { label: "Ẩn bài", disabled: !canPublish, onClick: () => onHidden(true) }

  return (
    <>
      <div className="que-detail-body">
        <header className="grid gap-1">
          {hidden && (
            <Badge variant="secondary" className="justify-self-start">
              Đã ẩn
            </Badge>
          )}
          <h2 className="type-page-title text-pretty">{title}</h2>
          <MetaFacts
            className="type-body"
            facts={[
              { label: "Người đăng", value: post.authorName, icon: <UserRound className={ICON} /> },
              page &&
                page.name !== post.authorName && {
                  label: "Trang",
                  value: page.name,
                  icon: <FileText className={ICON} />,
                },
              {
                label: "Đăng lúc",
                value: <LocalTime value={post.createdAt} format={WHEN} />,
                icon: <Clock3 className={ICON} />,
              },
              !figures && {
                label: "Lượt xem",
                value: formatNumber(post.views ?? 0),
                icon: <Eye className={ICON} />,
              },
              !figures && {
                label: "Lượt thích",
                value: formatNumber(post.likes),
                icon: <ThumbsUp className={ICON} />,
              },
              {
                label: "Bình luận",
                value: formatNumber(post.comments),
                icon: <MessageCircle className={ICON} />,
              },
            ]}
          />
        </header>
        {figures}
        <section className="grid gap-2" aria-label="Gắn với">
          <h3 className="type-label pst-soft">Gắn với</h3>
          <SubjectTags
            value={chosen}
            offered={suggested.named}
            names={names}
            onChange={canWrite ? (tagging ? setPicked : onSubjects) : undefined}
          />
        </section>
        {video && <VideoStill video={video} title={title} />}
        {images.length > 0 && (
          <div className="pst-images" data-many={images.length > 1 || undefined}>
            {images.map((src, index) => (
              <ImagePreview
                key={src}
                src={src}
                alt={`Ảnh ${index + 1} của bài`}
                showHint={false}
                gallery={{ images: images.map((path) => ({ path, title })), index }}
              >
                <img src={src} alt="" loading="lazy" />
              </ImagePreview>
            ))}
          </div>
        )}
        {post.body.trim() && post.body.trim() !== title && <LinkedText text={referenceInputPlainText(post.body)} />}
      </div>
      <QueueFoot
        main={
          hidden
            ? { label: "Hiện lại", disabled: !canPublish, onClick: () => onHidden(false) }
            : tagging
              ? {
                  label: chosen.length > 1 ? `Gắn ${chosen.length} mục` : "Gắn",
                  disabled: !canWrite || !chosen.length,
                  onClick: () => onSubjects(chosen),
                }
              : undefined
        }
        skip={
          hidden
            ? undefined
            : tagging
              ? { label: "Không gắn", disabled: !canWrite, onClick: () => onSubjects([]) }
              : hide
        }
      >
        {tagging && !hidden && (
          <Button type="button" variant="ghost" disabled={hide.disabled} onClick={hide.onClick}>
            <EyeOff aria-hidden /> {hide.label}
          </Button>
        )}
        {!hidden && (
          <Button asChild variant="ghost" size="icon">
            <a
              href={`${publicSite}/posts/${encodeURIComponent(post.id)}`}
              target="_blank"
              rel="noreferrer"
              aria-label="Mở trên Stream"
              title="Mở trên Stream"
            >
              <ExternalLink aria-hidden />
            </a>
          </Button>
        )}
      </QueueFoot>
    </>
  )
}
