import type { FeedPost, PageSlice } from "@aov/community-contracts"
import type { DeskPost, PostFigures, PostMeasure, TopWriter } from "@aov/community-contracts/post-figures"
import type { PostCounts, PostShelf } from "@aov/community-contracts/post-subjects"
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

/** What a list of the desk holds: its shelf, what is searched for, and what ranks it within the last days, if anything. */
export interface PostList {
  shelf: PostShelf
  query: string
  by?: PostMeasure
  days?: number
}

/** Every cache key of the post desk; a change to a post refreshes `all`. */
export const postDeskKeys = {
  all: ["post-desk"] as const,
  lists: ["post-desk", "list"] as const,
  /** One list whatever its period is. */
  ranking: (actorKey: string, { shelf, query, by }: PostList) =>
    ["post-desk", "list", actorKey, shelf, query, by ?? null] as const,
  list: (actorKey: string, list: PostList) => [...postDeskKeys.ranking(actorKey, list), list.days ?? null] as const,
  writers: (actorKey: string, by: PostMeasure, days: number) => ["post-desk", "writers", actorKey, by, days] as const,
  /** The figures of one post, or of all without its id. */
  figures: (actorKey: string, days: number, id?: string) =>
    ["post-desk", "figures", actorKey, days, id ?? null] as const,
  allCounts: ["post-desk", "counts"] as const,
  counts: (actorKey: string, query: string) => ["post-desk", "counts", actorKey, query] as const,
}

/** Admin's post desk (ADR-058): every post of pages and members, what each is about, and whether it shows. */
export const postDeskApi = {
  /** Newest first, or ranked by views or likes within the last days (ADR-093); never a draft. */
  list: ({ shelf, query, by, days }: PostList, page: number) => {
    const rank: Record<string, string> = by ? { by, days: String(days) } : {}
    return communityRequest<PageSlice<DeskPost>>(
      `/admin/posts?${searched(query, { state: shelf, ...rank, page: String(page), size: String(POST_DESK_SIZE) })}`,
    )
  },
  counts: (query: string) => communityRequest<PostCounts>(`/admin/posts/counts?${searched(query)}`),
  /** The pages and members whose posts had the most views or likes within the last days. */
  writers: (by: PostMeasure, days: number) =>
    communityRequest<TopWriter[]>(`/admin/posts/writers?by=${by}&days=${days}`),
  /** The views and likes of each of the last days, of one post or of all. */
  figures: (days: number, id?: string) =>
    communityRequest<PostFigures>(`/admin/posts/${id ? `${encodeURIComponent(id)}/` : ""}figures?days=${days}`),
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
