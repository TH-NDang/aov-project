import type { FeedPost, PageSlice } from "@aov/community-contracts"
import type { PostCounts, PostShelf } from "@aov/community-contracts/post-subjects"
import type { ViewReport, ViewedPost, ViewedWriter } from "@aov/community-contracts/post-views"
import { communityRequest } from "@/app/auth/session"

/** Posts a page of the desk holds. */
export const POST_DESK_SIZE = 20

const send = <T>(path: string, method: string, body: unknown) =>
  communityRequest<T>(path, { method, body: JSON.stringify(body) })

/** A search only when it has words, so an empty box asks for every post. */
const searched = (query: string, rest: Record<string, string> = {}) => {
  const params = new URLSearchParams(rest)
  if (query.trim()) params.set("q", query.trim())
  return params.toString()
}

/** Every cache key of the post desk; a change to a post refreshes `all`. */
export const postDeskKeys = {
  all: ["post-desk"] as const,
  lists: ["post-desk", "list"] as const,
  list: (actorKey: string, shelf: PostShelf, query: string) => ["post-desk", "list", actorKey, shelf, query] as const,
  /** Among the lists, so a change to a post shows here as well. */
  viewed: (actorKey: string, days: number) => ["post-desk", "list", actorKey, "viewed", days] as const,
  writers: (actorKey: string, days: number) => ["post-desk", "writers", actorKey, days] as const,
  /** The views of one post, or of all without its id. */
  views: (actorKey: string, days: number, id?: string) => ["post-desk", "views", actorKey, days, id ?? null] as const,
  allCounts: ["post-desk", "counts"] as const,
  counts: (actorKey: string, query: string) => ["post-desk", "counts", actorKey, query] as const,
}

/** Admin's post desk (ADR-058): every post of pages and members, what each is about, and whether it shows. */
export const postDeskApi = {
  /** Newest first, never a draft. */
  list: (shelf: PostShelf, query: string, page: number) =>
    communityRequest<PageSlice<FeedPost>>(
      `/admin/posts?${searched(query, { state: shelf, page: String(page), size: String(POST_DESK_SIZE) })}`,
    ),
  counts: (query: string) => communityRequest<PostCounts>(`/admin/posts/counts?${searched(query)}`),
  /** The posts read within the last days, the most read first (ADR-093). */
  viewed: (days: number, page: number) =>
    communityRequest<PageSlice<ViewedPost>>(
      `/admin/posts/views/posts?${new URLSearchParams({ days: String(days), page: String(page), size: String(POST_DESK_SIZE) })}`,
    ),
  /** The pages and members whose posts were read the most within the last days. */
  writers: (days: number) => communityRequest<ViewedWriter[]>(`/admin/posts/views/writers?days=${days}`),
  /** The views of each of the last days, of one post or of all. */
  views: (days: number, id?: string) =>
    communityRequest<ViewReport>(`/admin/posts/${id ? `${encodeURIComponent(id)}/` : ""}views?days=${days}`),
  /**
   * Replaces what the post is about, each `kind:id`. An empty list says it is about nothing, so it stops waiting for a
   * subject; with `settled` false it waits again.
   */
  subjects: (id: string, subjects: readonly string[], settled = true) =>
    send<FeedPost>(`/admin/posts/${encodeURIComponent(id)}/subjects`, "PUT", { subjects, settled }),
  visibility: (id: string, hidden: boolean) =>
    send<FeedPost>(`/admin/posts/${encodeURIComponent(id)}/visibility`, "POST", { hidden }),
}

/** The words of a failed step on the desk, from its problem code. */
export function postDeskError(error: unknown): string {
  const code = (error as { code?: string })?.code
  if (code === "PAGE_NOT_FOUND") return "Không tìm thấy bài này. Bài có thể vừa bị xóa."
  if (code === "PAGE_INVALID_CONTENT")
    return "Một thẻ không còn trên trang (đội, tuyển thủ hay giải đã gỡ). Bỏ thẻ đó rồi lưu lại."
  if (code === "FORBIDDEN" || code === "PAGE_ACTION_FORBIDDEN") return "Bạn chưa có quyền làm việc này."
  return "Chưa hoàn tất thao tác. Hãy kiểm tra kết nối và thử lại."
}
