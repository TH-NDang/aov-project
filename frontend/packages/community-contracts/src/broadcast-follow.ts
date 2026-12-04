/**
 * Following a tournament's broadcasts (ADR-049): the server reads the uploads of the tournament's YouTube channels and
 * of the Vietnamese esports channel, fills open matches with the pairings and hours they show, opens those matches and
 * gives them their videos. Codes, not sentences: Admin words them.
 */
export type BroadcastEventKind =
  | "FILLED"
  | "TIMED"
  | "OPENED"
  | "VIDEO_ADDED"
  | "VIDEO_UPGRADED"
  | "VIDEO_TIMED"
  | "VIDEO_OTHERS"
  | "PUBLISHED"
  | "HELD"
export type BroadcastPendingReason = "NO_OPEN_MATCH" | "WAITS_FOR_RESULT" | "UNKNOWN_TEAM" | "DRAFT_BUSY"
export type BroadcastChannelRead = {
  id: string
  title: string
  /** The channel whose video is a match's main video wherever it has one. */
  preferred: boolean
  /** Uploads of the channel that named the tournament. */
  videos: number
  /** False when the list stopped short of the tournament's start: quota spent or YouTube did not answer. */
  complete: boolean
  error?: string | null
}
export type BroadcastEvent = {
  at: string
  kind: BroadcastEventKind
  matchKey?: string | null
  matchLabel?: string | null
  teamA?: string | null
  teamB?: string | null
  url?: string | null
}
export type BroadcastPending = {
  reason: BroadcastPendingReason
  teamA?: string | null
  teamB?: string | null
  /** yyyy-mm-dd, the day of the broadcast. */
  day?: string | null
  /** A name in a title that no team of the tournament answers to. */
  name?: string | null
  videoId?: string | null
}
export type BroadcastFollowReport = {
  checkedAt: string
  channels: BroadcastChannelRead[]
  /** Changes of recent runs, newest first. */
  events: BroadcastEvent[]
  /** What the last run could not place. */
  pending: BroadcastPending[]
  error?: string | null
}
export type BroadcastFollow = {
  tournamentId: string
  /** Whether background runs read the tournament while it is played. */
  enabled: boolean
  /** Extra words that name the tournament in video titles. */
  tags: string[]
  /** Words the server finds by itself from the tournament's and its circuit's names. */
  defaultTags: string[]
  /** Background runs read the tournament now: it is on, the server's runs are on and the days are around today. */
  running: boolean
  /** YouTube can be read at all: the server has a Data API key. */
  available: boolean
  checkedAt?: string | null
  changedAt?: string | null
  report?: BroadcastFollowReport | null
}
