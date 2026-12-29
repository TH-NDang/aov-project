import type {
  DocumentView,
  GameContent,
  Loadout,
  Participant,
  Selection,
  SeriesContent,
} from "@aov/community-contracts"
import { buildOf } from "./build"
import { eraOf } from "./recording-eras"
import { DRAFT_ORDER, readDraft } from "./draft"
import { atVideo } from "./game-times"
import { readTimeline } from "./timeline-io"
import { youtubeVideoId } from "./vod"
import { formatClock } from "@/lib/clock"

export type StepStatus = "done" | "partial" | "todo"
/** What of a game a step is about; it decides the tool that records it. */
export type ProgressTarget = "sync" | "draft" | "loadout" | "equipment" | "composer" | "result" | "data"
export type ProgressStep = {
  id: string
  label: string
  /** What is still missing, where the label names more: a result whose winner is known lacks only its length. */
  gap?: string
  detail: string
  status: StepStatus
  /** How much of it there is, for a step that is counted. */
  count?: { value: number; total: number }
  /** Part of a complete record. A game may be published without it unless the step also `blocks`. */
  required: boolean
  /** The game cannot be published before this is done. */
  blocks?: boolean
  /** Not recorded for games of the tournament's period (spells before 2021): it counts for nothing. */
  skipped?: boolean
  target: ProgressTarget
}
/** What each step is about, for a link that names the step before its game is read. */
export const STEP_TARGETS: Readonly<Record<string, ProgressTarget>> = {
  video: "sync",
  draft: "draft",
  bans: "draft",
  heroes: "draft",
  players: "loadout",
  spells: "loadout",
  enchantments: "loadout",
  arcana: "loadout",
  items: "equipment",
  moments: "composer",
  mvp: "result",
  result: "result",
  checks: "data",
}
/** `confirmed`: published and unchanged since; `changed`: published, then edited in the draft. */
export type RecordingState = "recording" | "ready" | "confirmed" | "changed"
export type RecordingProgress = {
  steps: ProgressStep[]
  done: number
  total: number
  state: RecordingState
  /** Nothing keeps the game from being published, also while players, spells or bans nobody saw are missing. */
  publishable: boolean
  /** Fields the service still reports as missing for publication. */
  missing: string[]
  /**
   * Nobody asks for the video of its match (see `videoExcused`) and the game has none of its own: what only a video
   * shows and is not there is not asked for. A game that still lacks its heroes then cannot be published and needs
   * nothing more.
   */
  lost: boolean
}

/** What only a broadcast shows of a game; the publication checks mostly name the same parts. */
const VIDEO_STEPS = new Set([
  "video",
  "draft",
  "bans",
  "heroes",
  "players",
  "spells",
  "enchantments",
  "arcana",
  "items",
  "moments",
  "checks",
])
const SEATS = 10
/** Bans a side has from 2019 on. */
const BANS_PER_SIDE = 4
/** Publishing touches the record right after setting `publishedAt`; anything later is an edit. */
const EDIT_MARGIN_MS = 2000

const present = (selection: Selection | null | undefined) => !!(selection?.id || selection?.name?.trim())
const status = (value: number, total: number): StepStatus => (value >= total ? "done" : value > 0 ? "partial" : "todo")

/**
 * How many bans a side of a match's games should have: four from 2019, the year every draft of the data bans four;
 * before that as many as the most any game of the match holds, since older stages banned two, three or four heroes
 * and the 2017 sources hardly record any. The tournament list counts the same way.
 */
export function bansPerSide(year: number | null | undefined, games: readonly DocumentView<GameContent>[]): number {
  if (year == null || year >= 2019) return BANS_PER_SIDE
  const most = games.flatMap((game) => game.content.sides.map((side) => side.bans.filter(present).length))
  return Math.min(BANS_PER_SIDE, Math.max(0, ...most))
}

/** Tournaments from this year on are asked for the video of every match; an older match may go without one. */
export const VIDEO_ASKED_SINCE = 2023

/**
 * Whether nobody asks for the video of a match: its tournament's broadcasts are gone, or it has no video and is marked
 * as having none left or was played before 2023, when channels hid and deleted many (the owner, 2026-12-26). Its games
 * without a video of their own then ask for nothing only a video shows. The tournament list counts the same way.
 */
export const videoExcused = (
  series: Pick<SeriesContent, "sourceUrl" | "videoLost">,
  year: number | null | undefined,
  /** The tournament's broadcasts are gone. */
  videosLost = false,
) =>
  videosLost ||
  (!youtubeVideoId(series.sourceUrl) && (!!series.videoLost || (year != null && year < VIDEO_ASKED_SINCE)))

function loadoutStep(
  id: string,
  label: string,
  participants: Participant[],
  pick: (participant: Participant) => Loadout<unknown>,
): ProgressStep {
  const loadouts = participants.map(pick)
  const known = loadouts.filter((loadout) => loadout.status === "KNOWN").length
  const partial = loadouts.filter((loadout) => loadout.status === "PARTIAL").length
  const hidden = loadouts.filter((loadout) => loadout.status === "NOT_SHOWN").length
  const missing = SEATS - known - partial - hidden
  const timed = loadouts.filter((loadout) => loadout.observedAtSeconds != null).length
  const parts = [
    known && `${known} rõ`,
    partial && `${partial} một phần`,
    hidden && `${hidden} không hiển thị`,
    missing > 0 && `${missing} chưa ghi`,
    timed && `${timed} có mốc`,
  ].filter(Boolean)
  return {
    id,
    label,
    detail: parts.join(", ") || "Chưa ghi",
    count: { value: SEATS - Math.max(0, missing), total: SEATS },
    status: missing <= 0 ? "done" : missing < SEATS ? "partial" : "todo",
    required: false,
    target: "loadout",
  }
}

/** How many players have items: a list somebody wrote, or the inventory they ended the game with. */
function itemsStep(participants: Participant[], duration: number | null | undefined): ProgressStep {
  const builds = participants.map((participant) => buildOf(participant, duration))
  const recorded = builds.filter((build) => build.steps.length).length
  return {
    id: "items",
    label: "Trang bị",
    detail: `${recorded}/${SEATS}`,
    count: { value: recorded, total: SEATS },
    status: status(recorded, SEATS),
    required: false,
    target: "equipment",
  }
}

/**
 * What has been recorded for one game and what is still missing. Bans, picks, players, spells, the result and the
 * service's publication checks make a complete record, but only the picks, the winner and those checks hold a
 * publication back: what a broadcast did not show stays unknown. The video, ban/pick turns, emblems, arcana, items and
 * moments are tracked and optional, and so is the MVP, which not every tournament names. A game of a tournament played
 * before 2021 records neither spells, emblems, arcana, items nor moments, and one played before 2026 no arcana: given
 * its `year`, those steps are skipped.
 * Where the video of its match is `excused` (see `videoExcused`), a game without a video of its own skips what only a
 * video shows and is not there; what blocks a publication still does. A game with a pick mode has no bans and no turns.
 */
export function recordingProgress(
  entry: DocumentView<GameContent>,
  year?: number | null,
  excused = false,
  /** Bans a side should have, as `bansPerSide` tells for the game's match. */
  banLimit = BANS_PER_SIDE,
): RecordingProgress {
  const content = entry.content
  const participants = content.sides.flatMap((side) => side.participants)
  const draft = readDraft(content)
  const events = readTimeline(content)
  const live = content.sourceTimestampSeconds != null
  const video = !!youtubeVideoId(content.sourceUrl)

  const undrafted = !!content.pickMode
  const limit = undrafted ? 0 : banLimit
  const bans = content.sides.reduce((sum, side) => sum + Math.min(limit, side.bans.filter(present).length), 0)
  const banTotal = limit * content.sides.length
  const heroes = participants.filter((participant) => present(participant.hero)).length
  const players = participants.filter((participant) => participant.playerId).length
  const spells = participants.filter((participant) => present(participant.spell)).length
  const kills = events.filter((event) => event.kind === "KILL").length
  const objectives = events.filter((event) => event.kind === "OBJECTIVE").length
  const turns = draft.turns.length

  const listed: ProgressStep[] = [
    {
      id: "video",
      label: "Video và vào trận",
      detail:
        video && live
          ? `Vào trận lúc ${atVideo(content.sourceTimestampSeconds!)}`
          : video
            ? "Đã gắn video, chưa đặt mốc vào trận"
            : "Chưa gắn video",
      status: video && live ? "done" : video ? "partial" : "todo",
      required: false,
      target: "sync",
    },
    {
      id: "draft",
      label: "Cấm chọn theo lượt",
      detail:
        draft.startSecond == null && draft.lockedSecond == null && !turns
          ? "Chưa ghi theo lượt"
          : `${turns}/${DRAFT_ORDER.length} lượt, ${draft.lockedSecond != null ? `chốt ${atVideo(draft.lockedSecond)}` : "chưa chốt"}`,
      count: { value: turns, total: DRAFT_ORDER.length },
      status:
        turns >= DRAFT_ORDER.length && draft.lockedSecond != null
          ? "done"
          : turns || draft.startSecond != null || draft.lockedSecond != null
            ? "partial"
            : "todo",
      required: false,
      target: "draft",
    },
    {
      id: "bans",
      label: "Cấm",
      detail: undrafted ? "Ván không có lượt cấm" : banTotal ? `${bans}/${banTotal}` : "Trận không ghi lượt cấm",
      count: { value: bans, total: banTotal },
      status: status(bans, banTotal),
      required: true,
      target: "draft",
    },
    {
      id: "heroes",
      label: "Tướng",
      detail: `${heroes}/${SEATS}`,
      count: { value: heroes, total: SEATS },
      status: status(heroes, SEATS),
      required: true,
      blocks: true,
      target: "draft",
    },
    {
      id: "players",
      label: "Tuyển thủ",
      detail: `${players}/${SEATS}`,
      count: { value: players, total: SEATS },
      status: status(players, SEATS),
      required: true,
      target: "loadout",
    },
    {
      id: "spells",
      label: "Phụ trợ",
      detail: `${spells}/${SEATS}`,
      count: { value: spells, total: SEATS },
      status: status(spells, SEATS),
      required: true,
      target: "loadout",
    },
    loadoutStep("enchantments", "Phù hiệu", participants, (participant) => participant.enchantments),
    loadoutStep("arcana", "Bảng ngọc", participants, (participant) => participant.arcana),
    itemsStep(participants, content.durationSeconds),
    {
      id: "moments",
      label: "Diễn biến",
      detail: events.length ? `${kills} hạ gục, ${objectives} mục tiêu, ${events.length} mốc` : "Chưa ghi mốc nào",
      status: events.length ? "done" : "todo",
      required: false,
      target: "composer",
    },
    {
      id: "mvp",
      label: "MVP",
      detail: content.mvpPlayerId ? "Đã chọn" : "Chưa chọn",
      status: content.mvpPlayerId ? "done" : "todo",
      required: false,
      target: "result",
    },
    {
      id: "result",
      label: "Kết quả",
      gap: content.winner ? "Thời lượng" : undefined,
      detail: [
        content.winner ? `Bên ${content.winner === "BLUE" ? "xanh" : "đỏ"} thắng` : "Chưa có đội thắng",
        content.durationSeconds != null ? formatClock(content.durationSeconds) : "chưa có thời lượng",
      ].join(", "),
      status:
        content.winner && content.durationSeconds != null
          ? "done"
          : content.winner || content.durationSeconds != null
            ? "partial"
            : "todo",
      required: true,
      blocks: !content.winner,
      target: "result",
    },
    {
      id: "checks",
      label: "Điều kiện xuất bản",
      detail: entry.missingFields.length
        ? `Máy chủ còn báo ${entry.missingFields.length} mục`
        : "Máy chủ không báo thiếu",
      status: entry.missingFields.length ? "todo" : "done",
      required: true,
      blocks: true,
      target: "data",
    },
  ]
  const skipped = new Set([...(year == null ? [] : eraOf(year).skippedSteps), ...(undrafted ? ["draft"] : [])])
  const unseen = excused && !video
  const steps = listed.map((step) =>
    skipped.has(step.id)
      ? { ...step, required: false, blocks: false, skipped: true }
      : unseen && VIDEO_STEPS.has(step.id) && step.status !== "done"
        ? { ...step, required: false, skipped: true }
        : step,
  )

  const required = steps.filter((step) => step.required)
  const done = required.filter((step) => step.status === "done").length
  const publishable = steps.every((step) => !step.blocks || step.status === "done")
  const published = entry.publishedAt ? Date.parse(entry.publishedAt) : null
  const edited = published != null && Date.parse(entry.updatedAt) - published > EDIT_MARGIN_MS
  return {
    steps,
    done,
    total: required.length,
    publishable,
    missing: entry.missingFields,
    lost: unseen && steps.some((step) => step.skipped && VIDEO_STEPS.has(step.id) && !skipped.has(step.id)),
    state:
      published != null
        ? edited
          ? "changed"
          : "confirmed"
        : done === required.length && publishable
          ? "ready"
          : "recording",
  }
}
