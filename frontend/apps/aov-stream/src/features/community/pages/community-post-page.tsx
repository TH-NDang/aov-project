import { useState } from "react"
import { useNavigate, useParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamHead } from "../../../components/stream-head"
import { useStreamLocale } from "../../../components/stream-locale"
import { StreamShell } from "../../../components/stream-shell"
import { ApiError } from "../../../lib/api-client"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { hasPageBefore } from "../../../lib/page-history"
import { useFollowedIds } from "../../../lib/community-queries"
import { useCommunitySession } from "../../../lib/stream-auth"
import { PostCard } from "../components/community-post"
import { PostComments } from "../components/post-comments"
import { PostReportForm } from "../components/post-forms"
import { STREAM_SITE_NAME } from "../../../lib/stream-head"
import "../components/community.css"
import "./community-post-page.css"

/**
 * One post at its own address (`/posts/{id}`), the place a member's comment or a shared link leads to. A phone shows it
 * as it shows any post it opens, with the way back on top and the comment box at the foot; a computer shows the post
 * with its comments under it. A post that is not published, or whose page was withdrawn, reads as missing.
 */
export function CommunityPostPage() {
  const { id = "" } = useParams()
  const { text } = useStreamLocale()
  const session = useCommunitySession()
  const signedIn = session.status === "authenticated"
  const compact = usePageLayout() === "compact"
  const navigate = useNavigate()
  const followedIds = useFollowedIds()
  const [reporting, setReporting] = useState<{ commentId: string; at: number } | null>(null)
  const item = useQuery({
    queryKey: communityKeys.post(id, signedIn ? session.revision : 0),
    queryFn: () => communityApi.post(id, signedIn),
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 2,
  })
  const back = () => (hasPageBefore() ? navigate(-1) : navigate("/"))
  const title = item.data?.post.title || item.data?.post.authorName
  return (
    <StreamShell>
      <StreamHead
        title={
          title
            ? `${title} — ${STREAM_SITE_NAME}`
            : text(`Bài viết — ${STREAM_SITE_NAME}`, `Post — ${STREAM_SITE_NAME}`)
        }
      />
      <div className="cp-container">
        <div className="cp-post-page">
          {item.isPending ? (
            <div
              className="hub-skeleton ps-skeleton"
              role="status"
              aria-label={text("Đang tải bài viết", "Loading the post")}
            />
          ) : item.isError ? (
            <section className="hub-state" role="alert">
              <h1>{text("Không xem được bài viết này", "This post is not available")}</h1>
              <p>
                {text(
                  "Bài không có, chưa đăng hoặc đã bị ẩn.",
                  "There is no such post, or it is not published or was hidden.",
                )}
              </p>
            </section>
          ) : compact ? (
            <PostCard post={item.data.post} page={item.data.page} role="" following={followedIds} detail={back} />
          ) : (
            <>
              <PostCard post={item.data.post} page={item.data.page} role="" following={followedIds} />
              <section className="cp-post-page-comments" aria-labelledby="post-page-comments">
                <h2 id="post-page-comments">{text("Bình luận", "Comments")}</h2>
                <PostComments
                  post={item.data.post}
                  page={item.data.page}
                  role=""
                  onReport={(commentId) => setReporting({ commentId, at: Date.now() })}
                />
                {reporting && (
                  <PostReportForm
                    key={reporting.at}
                    post={item.data.post}
                    commentId={reporting.commentId}
                    onClose={() => setReporting(null)}
                  />
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </StreamShell>
  )
}
