import { useState } from "react"
import type { CommunityPost, PageCard, PageRole } from "@aov/community-contracts"
import { formatInZone, useUserTimeZone } from "@aov/ui/lib/time-zone"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { pinnedSummary } from "../model/post-form"
import { PostCard } from "./community-post"
import "./pinned-post.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"

/**
 * The pinned post at the head of a page's journal, folded to one line with its picture and headline, so the newest
 * posts stay on the first screen. Opened, it is the whole post in its place. `besides` is the subject the page speaks
 * for, which its own post need not name.
 */
export function PinnedPost({
  post,
  role,
  page,
  opens,
  besides,
}: {
  post: CommunityPost
  role: PageRole | ""
  page?: PageCard | null
  opens?: () => void
  besides?: string
}) {
  const { text, languageTag } = useStreamLocale()
  const zone = useUserTimeZone()
  const [open, setOpen] = useState(false)
  if (open) return <PostCard post={post} role={role} page={page} onPage besides={besides} opened />
  const { picture, headline } = pinnedSummary(post)
  return (
    <article className="ps-post">
      <div className="ps-main">
        <button
          type="button"
          className="ps-pin-row"
          aria-expanded={false}
          onClick={() => (opens ? opens() : setOpen(true))}
        >
          {picture ? (
            <img src={picture} alt="" loading="lazy" decoding="async" />
          ) : (
            <span className="ps-pin-mark" aria-hidden="true">
              <StreamIcon name="pin" size={20} />
            </span>
          )}
          <span className="ps-pin-words">
            <strong>{headline}</strong>
            <small>
              <MetaFacts
                facts={[
                  {
                    key: "pinned",
                    icon: <StreamIcon name="pin" size={13} />,
                    tone: "accent",
                    value: text("Đã ghim", "Pinned"),
                  },
                  {
                    key: "day",
                    icon: <StreamIcon name="calendar" size={13} />,
                    value: formatInZone(
                      post.createdAt,
                      zone,
                      { day: "numeric", month: "numeric", year: "numeric" },
                      languageTag,
                    ),
                  },
                  { key: "read", value: text("Xem bài", "Read the post") },
                ]}
              />
            </small>
          </span>
          <StreamIcon name="chevronDown" size={18} />
        </button>
      </div>
    </article>
  )
}
