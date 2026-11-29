import type { CommunityPost, PageCard, PageRole } from "@aov/community-contracts"
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@aov/ui/components/public-overlay"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { PostComments } from "./post-comments"
import "./post-comments-sheet.css"

/**
 * A post's comments, opened by its comment button: a sheet from the bottom on a phone, a panel over the page on a
 * computer. The comments scroll under their heading; the box to write one stays at the foot.
 */
export function PostCommentsSheet({
  open,
  onOpenChange,
  post,
  page,
  role,
  onReport,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  post: CommunityPost
  page?: PageCard | null
  role: PageRole | ""
  onReport: (commentId: string) => void
}) {
  const { text, languageTag } = useStreamLocale()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="pc-sheet" showCloseButton={false} aria-describedby={undefined}>
        <div className="pc-sheet-head">
          <DialogTitle className="pc-sheet-title">
            {text("Bình luận", "Comments")}
            {post.comments > 0 && <span>{post.comments.toLocaleString(languageTag)}</span>}
          </DialogTitle>
          <DialogClose asChild>
            <button type="button" className="hub-icon-button pc-sheet-close" aria-label={text("Đóng", "Close")}>
              <StreamIcon name="close" size={18} />
            </button>
          </DialogClose>
        </div>
        <div className="pc-sheet-body">
          {open && <PostComments post={post} page={page} role={role} onReport={onReport} />}
        </div>
      </DialogContent>
    </Dialog>
  )
}
