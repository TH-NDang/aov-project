import type {
  Catalog,
  EquipmentSnapshot,
  GameSide,
  Lane,
  Participant,
  PublishedGame,
  Selection,
  SeriesContent,
} from "@aov/community-contracts"
import { matchRound } from "./match-labels.ts"

export type CatalogKind = "heroes" | "items" | "arcana" | "enchantments" | "spells"

/** Each lane in Vietnamese and in English, in the order a lineup is listed. */
export const LANE_NAMES = {
  TOP: ["Đường Caesar", "Dark Slayer lane"],
  JUNGLE: ["Đi rừng", "Jungle"],
  MID: ["Đường giữa", "Mid lane"],
  DRAGON: ["Đường Rồng", "Abyssal Dragon lane"],
  SUPPORT: ["Hỗ trợ", "Support"],
} as const
/** The lanes in that order. */
export const LANES = Object.keys(LANE_NAMES) as Lane[]
/** How much of a loadout the source showed, in Vietnamese and in English. */
export const OBSERVATION_NAMES = {
  UNKNOWN: ["Chưa thu thập", "Not collected"],
  NOT_SHOWN: ["Nguồn không hiển thị", "Not shown by the source"],
  PARTIAL: ["Hiện một phần", "Partly shown"],
  KNOWN: ["Đã ghi nhận", "Recorded"],
} as const
/** The name used when a pick is not linked to the wiki and carries no name of its own. */
export const UNKNOWN_REFERENCE = ["Chưa xác định", "Unknown"] as const
/** Whether a selection names anything; a record may hold an empty one for what nobody saw. */
export const present = (selection?: Selection | null): selection is Selection =>
  !!selection && (!!selection.id || !!selection.name?.trim())
export function findReference(catalog: Catalog, kind: CatalogKind, selection?: Selection | null) {
  return selection?.id ? catalog[kind].find((item) => item.id === selection.id) : undefined
}
export function referenceName(
  catalog: Catalog,
  kind: CatalogKind,
  selection?: Selection | null,
  unknown: string = UNKNOWN_REFERENCE[0],
) {
  return findReference(catalog, kind, selection)?.name || selection?.name || unknown
}

/** What an address of the statistics calls a hero: its code, or its id or name while the wiki does not know it. */
export const heroKey = (catalog: Catalog, hero?: Selection | null) =>
  findReference(catalog, "heroes", hero)?.code || hero?.id || hero?.name?.trim() || null

/** Two letters standing in for a missing picture: the first letters of two words, or the start of a single one. */
export function nameInitials(name: string) {
  const words = name
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((word) => Array.from(word))
  const [first, second] = words
  if (!first) return "?"
  const capital = first[0]!.toLocaleUpperCase("vi-VN")
  return second
    ? capital + second[0]!.toLocaleUpperCase("vi-VN")
    : capital + (first[1] ?? "").toLocaleLowerCase("vi-VN")
}

/** A name that never breaks at its hyphen: "HCM-UTE" stays one word on a narrow row. */
export const unbroken = (name: string) => name.replace(/-/g, "\u2011")

export function clock(seconds: number) {
  const value = Math.max(0, Math.floor(seconds))
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`
}
export function snapshotAt(snapshots: EquipmentSnapshot[], seconds: number) {
  return snapshots
    .filter((snapshot) => snapshot.atSeconds <= seconds)
    .reduce<EquipmentSnapshot | undefined>(
      (last, next) => (!last || next.atSeconds > last.atSeconds ? next : last),
      undefined,
    )
}
export function observationTimes(sides: GameSide[]) {
  return [
    ...new Set(
      sides.flatMap((side) =>
        side.participants.flatMap((participant) => [
          ...participant.equipmentSnapshots.map((snapshot) => snapshot.atSeconds),
          ...participant.equipmentEvents.map((event) => event.atSeconds),
        ]),
      ),
    ),
  ].sort((a, b) => a - b)
}
export function orderedParticipants(participants: Participant[]) {
  return [...participants].sort((a, b) => LANES.indexOf(a.lane) - LANES.indexOf(b.lane))
}

/** The line the import wrote for the editors about where it found a video, its title quoted: nothing for a viewer. */
const IMPORTED_FROM = /^.*kho phân tích YouTube.*$/gm

/**
 * A note as plain lines. Notes imported from a wiki keep its markup: a template is replaced by the value it names
 * ("{{Player|NuNu|flag=th}}" reads "NuNu", "{{Abbr/ICT}}" reads "ICT", a flag reads nothing) and a line tag starts
 * a new line.
 */
export function plainNote(note: string) {
  return note
    .replace(/<\s*(?:br|hr)\s*\/?>/gi, "\n")
    .replace(IMPORTED_FROM, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\{\{([^{}]*)\}\}/g, (_, body: string) => {
      const [name = "", ...values] = body.split("|").map((part) => part.trim())
      if (/^flag$/i.test(name)) return ""
      return values.find((part) => !part.includes("=")) ?? (name.includes("/") ? name.slice(name.indexOf("/") + 1) : "")
    })
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
}

/**
 * What leads the name of the best player of a match in a note, as the backend reads it to link the player: a line that
 * starts with "MVP", its Vietnamese word for the match and what it says in brackets, or Liquipedia's "Player of the
 * Match" or "Finals MVP" anywhere in a line. Its name and the rest of the line follow.
 */
const MVP_LEAD = /(?:^MVP(?: trận)?(?: \([^)]*\))?|Player of the Match(?: - Finals? MVP)?|Finals? MVP): .*$/

/** The lines of a plain note without what they say of the best player of the match, where a plate shows them. */
export const withoutMvp = (note: string) =>
  note
    .split("\n")
    .map((line) => line.replace(MVP_LEAD, "").trim())
    .filter(Boolean)
    .join("\n")

/**
 * A series name without the pairing ("Round 18 · FPL vs SGP" reads "Round 18"): the teams stand beside it. A series
 * without a name reads its title in `locale`.
 */
export const seriesRound = (series?: Pick<SeriesContent, "name" | "title"> | null, locale = "vi-VN") =>
  matchRound(series?.name, series?.title, locale)

/** The sides of a game in the order of its series, so a team keeps its place from one game to the next. */
export function seriesSides(game: Pick<PublishedGame, "content" | "series">) {
  const first = game.content.sides.find((side) => side.teamId === game.series.teamAId)
  return first ? [first, ...game.content.sides.filter((side) => side !== first)] : game.content.sides
}

export type SeriesTeam = {
  teamId: string
  name: string
  shortName: string
  logoUrl?: string
  logoDarkUrl?: string | null
  /** Games won in the series, once its result is recorded. */
  score: number | null
  won: boolean
  lost: boolean
}

/**
 * Both teams of the series a game belongs to, with the series score and its winner once the score decides it. A team
 * the data does not name reads in `locale`.
 */
export function seriesTeams(game: Pick<PublishedGame, "series" | "teams">, locale = "vi-VN"): [SeriesTeam, SeriesTeam] {
  const english = locale.startsWith("en")
  const { teamAId, teamBId, bestOf, result } = game.series
  const a = result?.scoreA ?? null
  const b = result?.scoreB ?? null
  const decided = a != null && b != null && a !== b && Math.max(a, b) >= Math.floor(bestOf / 2) + 1
  return [teamAId, teamBId].map((teamId, index) => {
    const team = game.teams[teamId]
    const score = index === 0 ? a : b
    const ahead = decided && score === Math.max(a!, b!)
    return {
      teamId,
      name: team?.name || (english ? "No team information yet" : "Đội chưa có thông tin"),
      shortName: team?.shortName || team?.name || (english ? "Team" : "Đội"),
      logoUrl: team?.logoUrl,
      logoDarkUrl: team?.logoDarkUrl,
      score,
      won: ahead,
      lost: decided && !ahead,
    }
  }) as [SeriesTeam, SeriesTeam]
}

/** Whether a source showed anything of this kind for a player. A status alone, without entries, is not a record. */
export function hasLoadout(participant: Participant, kind: "arcana" | "enchantments") {
  const loadout = participant[kind]
  return (loadout.status === "KNOWN" || loadout.status === "PARTIAL") && loadout.entries.length > 0
}
