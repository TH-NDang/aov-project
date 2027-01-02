import type { ChannelSuggestion, CommunityReport, PageClaim } from "@aov/community-contracts"
import { playerName } from "@aov/ui/lib/player-name"
import { errorMessage } from "@/lib/api/errors"
import type { Feedback } from "../api/feedback-api"
import { pageError } from "../api/page-api"
import { readFeedback, type FeedbackText } from "./feedback-text"

export type InboxKind = "claim" | "channel" | "report" | "feedback"

/**
 * One thing somebody waits to hear back about. Reports on the same post, comment or collection are answered together, and
 * so are suggestions of one channel for one page.
 */
export type InboxEntry = { key: string; at: string } & (
  | { kind: "claim"; claim: PageClaim }
  | { kind: "channel"; suggestions: ChannelSuggestion[] }
  | { kind: "report"; reports: CommunityReport[] }
  | { kind: "feedback"; feedback: Feedback }
)
export type ChannelEntry = Extract<InboxEntry, { kind: "channel" }>
export type ReportEntry = Extract<InboxEntry, { kind: "report" }>

export const KIND_NAMES: Record<InboxKind, string> = {
  claim: "Nhận trang",
  channel: "Kênh YouTube",
  report: "Báo cáo",
  feedback: "Góp ý",
}

/** Reports on one post, comment or collection share a key; one about a page is a matter of its own. */
const reportKey = ({ id, postId, commentId, collectionId }: CommunityReport) =>
  commentId
    ? `comment:${commentId}`
    : postId
      ? `post:${postId}`
      : collectionId
        ? `collection:${collectionId}`
        : `report:${id}`

const byTime = (a: { at: string }, b: { at: string }) => a.at.localeCompare(b.at)

/** Everything that waits, those somebody is held up by first and the longest wait on top. */
export function inboxEntries(
  claims: readonly PageClaim[],
  channels: readonly ChannelSuggestion[],
  reports: readonly CommunityReport[],
  feedback: readonly Feedback[],
): InboxEntry[] {
  const reported = new Map<string, ReportEntry>()
  for (const report of [...reports].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const key = reportKey(report)
    const entry = reported.get(key)
    if (entry) entry.reports.push(report)
    else reported.set(key, { kind: "report", key, at: report.createdAt, reports: [report] })
  }
  const suggested = new Map<string, ChannelEntry>()
  for (const one of [...channels].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const key = `channel:${one.pageId ?? ""}:${one.channelKey}`
    const entry = suggested.get(key)
    if (entry) entry.suggestions.push(one)
    else suggested.set(key, { kind: "channel", key, at: one.createdAt, suggestions: [one] })
  }
  const people: InboxEntry[] = [
    ...claims.map((claim): InboxEntry => ({ kind: "claim", key: `claim:${claim.id}`, at: claim.createdAt, claim })),
    ...suggested.values(),
    ...reported.values(),
  ]
  const words = feedback.map((entry): InboxEntry => ({
    kind: "feedback",
    key: `feedback:${entry.id}`,
    at: entry.createdAt,
    feedback: entry,
  }))
  return [...people.sort(byTime), ...words.sort(byTime)]
}

/** What a report is about: the post, comment or collection by its writer, or the page. */
export function reportedName({ postId, commentId, collectionId, authorName, pageName }: CommunityReport) {
  if (!postId && !collectionId) return pageName || "Trang đã xóa"
  return `${commentId ? "Bình luận" : postId ? "Bài" : "Bộ sưu tập"} của ${authorName || "thành viên"}`
}

/** Where what was reported is read on Stream; nothing for a page, which is opened here. */
export function reportedPath({ postId, collectionId }: CommunityReport) {
  if (postId) return `/posts/${encodeURIComponent(postId)}`
  return collectionId ? `/collections/${encodeURIComponent(collectionId)}` : null
}

/** Whom a channel is suggested for, a player by their tournament name. */
export const suggestedName = ({ name, pageKind, person }: ChannelSuggestion) =>
  pageKind === "PLAYER" || (!pageKind && person === "PLAYER") ? playerName(name) : name

/** A suggested channel's address without the site: `@handle`, or `channel/UC…` where it is written by its id. */
export const channelHandle = (url: string) => url.replace("https://www.youtube.com/", "")

/** What feedback is about: the entry or the page it names, else who wrote it. */
export function feedbackName({ name }: Feedback, { target, path }: FeedbackText) {
  return target || (path ? `Trang ${decodeURI(path)}` : `Thư của ${name}`)
}

/** An entry as the list shows it: its name, and one line of what it says. */
export function entryLines(entry: InboxEntry): { name: string; line: string } {
  if (entry.kind === "claim") return { name: entry.claim.pageName, line: `${entry.claim.name} xin làm đại diện` }
  if (entry.kind === "channel") {
    const { suggestions } = entry
    const first = suggestions[0]!
    const many = suggestions.length > 1 && `${suggestions.length} người gửi`
    return {
      name: suggestedName(first),
      line: [first.person && "Đề cử", channelHandle(first.url), many].filter(Boolean).join(" · "),
    }
  }
  if (entry.kind === "report") {
    const { reports } = entry
    const [first] = reports
    return {
      name: reportedName(first!),
      line: reports.length > 1 ? `${reports.length} người báo cáo` : first!.reason,
    }
  }
  const words = readFeedback(entry.feedback.message)
  const [change] = words.changes
  return {
    name: feedbackName(entry.feedback, words),
    line: change?.label ? `${change.label}: ${change.text}` : (change?.text ?? ""),
  }
}

export const TOPIC_NAMES: Record<Feedback["topic"], string> = {
  SOURCE: "Nguồn ảnh",
  RIGHTS: "Quyền sử dụng ảnh",
  OTHER: "Góp ý",
}

/** A channel's address without what differs from one paste to the next. */
function channelOf(address: string) {
  const plain = address
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^(www|m)\./, "")
  return plain.replace(/[?#].*$/, "").replace(/\/+$/, "")
}

/** Whether a text names this channel, by any address under it: a post on the channel counts as well. */
export function namesChannel(addresses: readonly string[], channel: string) {
  const own = channelOf(channel)
  return addresses.some((address) => {
    const named = channelOf(address)
    return named === own || named.startsWith(`${own}/`)
  })
}

/** The words of an answer that did not go through, from the problem code of either service. */
export function inboxError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? ""
  if (code === "PAGE_CONFLICT") return "Mục này vừa được người khác xử lý."
  if (code === "PAGE_NOT_FOUND") return "Nội dung này không còn. Chọn “Giữ lại” để đóng báo cáo."
  if (code === "PAGE_INVALID_CONTENT")
    return "Yêu cầu đã được trả lời, trang đã có quản trị chính, hoặc đây là yêu cầu của chính bạn."
  if (code === "CHANNEL_SUGGESTION_ANSWERED") return "Góp ý này vừa được người khác trả lời."
  if (code === "CHANNEL_SUGGESTION_LISTED") return "Kênh này đã có trên một trang khác."
  if (code === "TOURNAMENT_PLAYER_SAME_NAME")
    return "Đã có tuyển thủ tên này. Mở trang của họ để gắn kênh, rồi từ chối đề cử này."
  if (code === "DUPLICATE_RECORD") return "Đường dẫn này đã có trang dùng. Hãy đổi đường dẫn khác."
  return code.startsWith("PAGE_") ? pageError(error) : errorMessage(error)
}
