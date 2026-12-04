import type {
  BroadcastEvent,
  BroadcastEventKind,
  BroadcastFollow,
  BroadcastPending,
  BroadcastPendingReason,
} from "@aov/community-contracts"
import { normalize } from "@/lib/text"

/** What a change did to a match, in the order the words are read. */
const CHANGE_WORDS: Partial<Record<BroadcastEventKind, string>> = {
  FILLED: "điền đội",
  TIMED: "thêm giờ",
  OPENED: "mở nhập kết quả",
  VIDEO_ADDED: "thêm video",
  VIDEO_UPGRADED: "đổi sang video riêng của trận",
  VIDEO_TIMED: "video mở đúng lúc trận bắt đầu",
  VIDEO_OTHERS: "thêm video kênh khác",
}
const CHANGE_ORDER = Object.keys(CHANGE_WORDS) as BroadcastEventKind[]

/** One line of the recent changes: a match and everything one run did to it. */
export type FollowChange = {
  at: string
  matchKey: string
  label?: string | null
  teamA?: string | null
  teamB?: string | null
  /** The words of the changes, in reading order. */
  changes: string[]
  /** The newest video the run gave the match. */
  url?: string | null
}

/** How the run that changed something left the changes: published, or waiting in the draft. */
export type FollowOutcome = "PUBLISHED" | "HELD" | "DRAFT"

/**
 * The recent changes, one line per match and run, newest first. A run's changes share its time, so the events of one
 * match at one time become one line.
 */
export function followChanges(events: BroadcastEvent[], limit = 8): FollowChange[] {
  const lines: FollowChange[] = []
  for (const event of events) {
    const words = CHANGE_WORDS[event.kind]
    if (!words || !event.matchKey) continue
    let line = lines.find((row) => row.at === event.at && row.matchKey === event.matchKey)
    if (!line) {
      if (lines.length >= limit) continue
      line = {
        at: event.at,
        matchKey: event.matchKey,
        label: event.matchLabel,
        teamA: event.teamA,
        teamB: event.teamB,
        changes: [],
      }
      lines.push(line)
    }
    if (!line.changes.includes(words)) line.changes.push(words)
    if (event.url && !line.url) line.url = event.url
  }
  for (const line of lines)
    line.changes.sort(
      (a, b) =>
        CHANGE_ORDER.findIndex((kind) => CHANGE_WORDS[kind] === a) -
        CHANGE_ORDER.findIndex((kind) => CHANGE_WORDS[kind] === b),
    )
  return lines
}

/** What became of the newest run that changed the tournament; absent when no run changed anything yet. */
export function lastOutcome(events: BroadcastEvent[]): FollowOutcome | undefined {
  const newest = events[0]
  if (!newest) return undefined
  const run = events.filter((event) => event.at === newest.at)
  if (run.some((event) => event.kind === "PUBLISHED")) return "PUBLISHED"
  if (run.some((event) => event.kind === "HELD")) return "HELD"
  return "DRAFT"
}

const PENDING_WORDS: Record<BroadcastPendingReason, string> = {
  NO_OPEN_MATCH: "không còn trận trống hợp với cặp này",
  WAITS_FOR_RESULT: "chờ tỷ số của trận trước",
  UNKNOWN_TEAM: "không đội nào trong giải mang tên này",
  DRAFT_BUSY: "bạn vừa sửa bản nháp, lần đọc sau mới ghi",
}

export const pendingWords = (reason: BroadcastPendingReason) => PENDING_WORDS[reason]

/** The open items, the ones about names first: those are what a person fixes by adding an alias to a team. */
export function sortedPending(pending: BroadcastPending[]): BroadcastPending[] {
  const order: BroadcastPendingReason[] = ["UNKNOWN_TEAM", "WAITS_FOR_RESULT", "NO_OPEN_MATCH", "DRAFT_BUSY"]
  return [...pending].sort((a, b) => order.indexOf(a.reason) - order.indexOf(b.reason))
}

export type FollowState = { tone: "ok" | "warn" | "neutral"; text: string }

/** One short state for the head of the panel. */
export function followState(follow: BroadcastFollow): FollowState {
  if (!follow.available) return { tone: "warn", text: "Máy chủ chưa có khóa YouTube" }
  if (!follow.enabled) return { tone: "neutral", text: "Đã tắt" }
  if (follow.running) return { tone: "ok", text: "Đang theo dõi" }
  return { tone: "neutral", text: "Ngoài ngày thi đấu" }
}

/** A word that names the tournament in titles: three letters or digits at least, as the server asks. */
export function validTag(value: string): boolean {
  return normalize(value).replace(/[^\p{L}\p{N}]/gu, "").length >= 3 && value.trim().length <= 80
}
