import type { ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { PartedHead } from "@/components/parted-head"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { useTournamentAccess } from "@/features/esports/data/use-esports-data"
import { useDetailOpen } from "@/hooks/use-detail-open"
import { postDeskApi, postDeskKeys } from "./api/post-desk-api"
import { ChatPart } from "./chat/chat-part"
import { InboxPart } from "./inbox/inbox"
import { useInbox } from "./inbox/use-inbox"
import { PostsPart, PostSearch } from "./posts/posts-part"
import { ViewsPart } from "./views/views-part"
import "./community-page.css"

/** What readers write: what they wait to hear back about, their posts on Stream, how much these are read, and chat. */
export function CommunityPage({ part }: { part: "inbox" | "posts" | "views" | "chat" }) {
  const { opened } = useDetailOpen()
  const access = useTournamentAccess()
  const inbox = useInbox()
  const posts = useQuery({
    queryKey: postDeskKeys.counts(access.actorKey, ""),
    queryFn: () => postDeskApi.counts(""),
    enabled: access.canRead,
  })
  const body = (): ReactNode => {
    if (access.me.isPending) return <LoadingState className="que-note" />
    if (part === "inbox")
      return inbox.mayAnswer || inbox.isError ? (
        <InboxPart inbox={inbox} />
      ) : (
        <EmptyState className="que-note">Bạn cần quyền duyệt nội dung để trả lời các mục này</EmptyState>
      )
    if (access.me.isError)
      return <ErrorState className="que-note" error={access.me.error} onRetry={() => void access.me.refetch()} />
    if (part === "posts" || part === "views")
      return access.canRead ? (
        part === "posts" ? (
          <PostsPart access={access} />
        ) : (
          <ViewsPart access={access} />
        )
      ) : (
        <EmptyState className="que-note">Bạn chưa có quyền xem bài viết</EmptyState>
      )
    return access.canPublish ? (
      <ChatPart />
    ) : (
      <EmptyState className="que-note">Bạn cần quyền duyệt nội dung để kiểm duyệt chat</EmptyState>
    )
  }

  return (
    <div className="cmp" data-open={opened || undefined}>
      <PartedHead title="Cộng đồng" counts={{ "/community": inbox.total, "/community/posts": posts.data?.untagged }}>
        {part === "posts" && <PostSearch />}
      </PartedHead>
      {body()}
    </div>
  )
}
