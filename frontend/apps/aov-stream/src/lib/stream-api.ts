import type { PageSlice } from "@aov/community-contracts"
import { streamText } from "../components/stream-locale"
import { COMMUNITY_API_ROOT, createApiRequest, isPersonalPath, readAllPages, WIKI_API_ROOT } from "./api-client"
import { accessToken } from "./stream-auth"

const PROBLEMS: Record<string, [string, string]> = {
  PAGE_NOT_FOUND: ["Không tìm thấy nội dung đã xuất bản.", "This published content could not be found."],
  PAGE_CONFLICT: [
    "Nội dung vừa được thay đổi. Vui lòng tải lại trước khi lưu.",
    "This content has just changed. Please reload before saving.",
  ],
  PAGE_ACTION_FORBIDDEN: ["Bạn chưa có quyền thực hiện thao tác này.", "You are not allowed to do this yet."],
  PAGE_INVALID_CONTENT: [
    "Thông tin chưa hợp lệ hoặc trạng thái đã thay đổi. Hãy kiểm tra lại trước khi gửi.",
    "Some details are not valid, or the status has changed. Please check again before sending.",
  ],
  COLLECTION_FULL: [
    "Đã đủ chỗ: mỗi bộ sưu tập giữ tối đa 200 mục, mỗi tài khoản 50 bộ.",
    "No room left: a collection holds up to 200 items, an account up to 50 collections.",
  ],
  TRANSLATION_RATE_LIMITED: [
    "Bạn đã dịch nhiều bài trong giờ qua. Thử lại sau nhé.",
    "You have translated many posts in the last hour. Try again later.",
  ],
  TRANSLATION_UNAVAILABLE: ["Tạm thời chưa dịch được bài viết.", "Posts cannot be translated right now."],
  TRANSLATION_FAILED: [
    "Chưa dịch được bài này. Thử lại sau nhé.",
    "This post could not be translated. Try again later.",
  ],
  CHANNEL_SUGGESTION_NO_CHANNEL: [
    "Link này không dẫn tới một kênh YouTube.",
    "This link does not lead to a YouTube channel.",
  ],
  CHANNEL_SUGGESTION_LISTED: ["Kênh này đã có trên web.", "The site has this channel already."],
  CHANNEL_SUGGESTION_WAITING: [
    "Bạn đã gửi kênh này và đang chờ trả lời.",
    "You have already sent this channel and it is waiting for an answer.",
  ],
  CHANNEL_SUGGESTION_TOO_MANY: [
    "Bạn có 10 góp ý đang chờ trả lời. Có kết quả rồi hãy gửi tiếp nhé.",
    "You have 10 suggestions waiting. Send more once they are answered.",
  ],
  LIVE_CHAT_TOO_FAST: ["Chậm lại chút rồi gửi tiếp nhé.", "Slow down a little, then send again."],
  LIVE_CHAT_MUTED: ["Bạn đang bị tạm khóa chat.", "You cannot chat for a while."],
  LIVE_CHAT_CLOSED: ["Buổi phát đã kết thúc, chat chỉ còn đọc.", "The broadcast is over; the chat is read only."],
  LIVE_CHAT_INVALID: ["Tin nhắn tối đa 200 ký tự.", "A message has at most 200 characters."],
  LIVE_CHAT_FULL: ["Phòng chat đang quá đông. Thử lại sau nhé.", "The chat is too busy now. Try again later."],
}

/**
 * The words of a community-service failure in the reader's language. A screen that knows what a code means for its
 * own action (a duplicate claim, say) reads `ApiError.code` and says it itself.
 */
function communityProblemText(status: number, code?: string) {
  const known = PROBLEMS[code ?? ""]
  if (known) return streamText(...known)
  if (status === 404) return streamText(...PROBLEMS.PAGE_NOT_FOUND!)
  if (status === 401) return streamText("Vui lòng đăng nhập lại.", "Please sign in again.")
  return streamText(
    "Chưa kết nối được máy chủ. Vui lòng thử lại.",
    "The server could not be reached. Please try again.",
  )
}

/** community-service: the reader's token goes only to `/me` routes, so public reads stay cacheable. */
export const communityRequest = createApiRequest({
  root: COMMUNITY_API_ROOT,
  token: (path) => (isPersonalPath(path) ? accessToken() : null),
  describe: (status, problem) => communityProblemText(status, problem.code),
})

/** Every row of a community list. */
export const communityGetAll = <T>(
  path: string,
  options?: { signal?: AbortSignal; size?: number; cache?: RequestCache },
) => readAllPages<T>((page, request) => communityRequest<PageSlice<T>>(page, request), path, options)

/** wiki-service's public catalog, read without the reader's token so its answers stay cacheable. */
export const wikiPublicRequest = createApiRequest({
  root: WIKI_API_ROOT,
  token: () => null,
  describe: (status, problem) => problem.detail || `HTTP ${status}`,
})

/** wiki-service, for the shared user profile; every one of these requests is the reader's own. */
export const wikiRequest = createApiRequest({
  root: WIKI_API_ROOT,
  token: () => accessToken(),
  describe: (status, problem) => problem.detail || `HTTP ${status}`,
})
