import type { Catalog, Lane, PictureFind, PictureKind, PictureReading, Reference } from "@aov/community-contracts"
import type { TeamView } from "./game-view"
import type { RosterOption } from "./line-up"

/** A part of a picture, in the picture's own pixels. */
export type Region = { x: number; y: number; width: number; height: number }

/** One thing of the game's catalogue, or one of its teams or players, found in the picture, where the picture shows it. */
export type PictureThing = {
  /** Tells apart two places that show the same thing. */
  key: string
  kind: PictureKind
  reference: Reference
  /** In the pixels of the whole picture. */
  box: Region
  sure: boolean
  /** How many of it the line of text said, for arcana. */
  count: number | null
  /** Things drawn the same, such as the levels of one spell; the first may be the right one instead. */
  alternatives: Reference[]
  /** A hero drawn in grey, as a screen draws a ban. */
  grey: boolean
  /** The lane of the mark beside a player's name. */
  lane: Lane | null
  /** The team of a player, or the team itself. */
  teamId: string | null
  /** A team found, with its logos. */
  team?: TeamView
}

/** The teams of the match and their registered players, which a picture is read for besides the catalogue. */
export type PicturePeople = {
  teams: readonly TeamView[]
  players: readonly (RosterOption & { teamId: string })[]
}

export const NO_PEOPLE: PicturePeople = { teams: [], players: [] }

/** The kinds in the order the tray shows them, with their names. */
export const PICTURE_KINDS: readonly { kind: PictureKind; label: string }[] = [
  { kind: "HERO", label: "Tướng" },
  { kind: "PLAYER", label: "Tuyển thủ" },
  { kind: "SPELL", label: "Phụ trợ" },
  { kind: "ENCHANTMENT", label: "Phù hiệu" },
  { kind: "ARCANA", label: "Ngọc" },
  { kind: "ITEM", label: "Trang bị" },
  { kind: "TEAM", label: "Đội" },
]

const LISTS: Record<
  Exclude<PictureKind, "TEAM" | "PLAYER">,
  "heroes" | "items" | "enchantments" | "spells" | "arcana"
> = {
  HERO: "heroes",
  ITEM: "items",
  ENCHANTMENT: "enchantments",
  SPELL: "spells",
  ARCANA: "arcana",
}

/** The pictures the reader is sent are never wider or higher than this, as the reader reads no more anyway. */
export const LONGEST_SIDE = 1920

/** A region smaller than this on either side is a click, not a region. */
export const SMALLEST_REGION = 24

/** The whole picture. */
export const wholeRegion = (width: number, height: number): Region => ({ x: 0, y: 0, width, height })

/**
 * The region between two points of a picture, held inside it. A drag too short to be meant as a region gives the whole
 * picture back.
 */
export function regionBetween(
  from: { x: number; y: number },
  to: { x: number; y: number },
  width: number,
  height: number,
): Region {
  const clamp = (value: number, most: number) => Math.min(most, Math.max(0, value))
  const left = clamp(Math.min(from.x, to.x), width)
  const top = clamp(Math.min(from.y, to.y), height)
  const right = clamp(Math.max(from.x, to.x), width)
  const bottom = clamp(Math.max(from.y, to.y), height)
  if (right - left < SMALLEST_REGION || bottom - top < SMALLEST_REGION) return wholeRegion(width, height)
  return { x: Math.round(left), y: Math.round(top), width: Math.round(right - left), height: Math.round(bottom - top) }
}

export const isWhole = (region: Region, width: number, height: number) =>
  region.x === 0 && region.y === 0 && region.width === width && region.height === height

/** How much a region is shrunk before it is sent, so that its longest side is at most `LONGEST_SIDE`. */
export const sentScale = (region: Region) => Math.min(1, LONGEST_SIDE / Math.max(region.width, region.height))

/** What a find names: a reference of the catalogue, or a team or player of the match with the team they play for. */
function named(
  kind: PictureKind,
  id: string,
  catalog: Catalog,
  people: PicturePeople,
): { reference: Reference; teamId: string | null; team?: TeamView } | null {
  if (kind === "TEAM") {
    const team = people.teams.find((entry) => entry.id === id)
    return team
      ? {
          reference: { id, code: "", name: team.shortName || team.name, iconUrl: team.logoUrl ?? null },
          teamId: id,
          team,
        }
      : null
  }
  if (kind === "PLAYER") {
    const player = people.players.find((entry) => entry.id === id)
    return player
      ? { reference: { id, code: "", name: player.name, iconUrl: player.photoUrl ?? null }, teamId: player.teamId }
      : null
  }
  const reference = catalog[LISTS[kind]].find((entry) => entry.id === id)
  return reference ? { reference, teamId: null } : null
}

/** A team or player shows in many places of a picture (a banner, the shirts, a scoreboard); the best one is kept. */
const ONE_PLACE: ReadonlySet<PictureKind> = new Set(["TEAM", "PLAYER"])
const placeRank = (found: PictureFind) => (found.lane ? 4 : 0) + (found.sure ? 2 : 0) + found.score

/**
 * The things a reading of a region found, named by the catalogue the game is recorded in and by the match's teams and
 * players, with their boxes in the pixels of the whole picture. What the catalogue does not hold any more is left out.
 */
export function pictureThings(
  reading: PictureReading,
  catalog: Catalog,
  region: Region,
  people: PicturePeople = NO_PEOPLE,
): PictureThing[] {
  const scale = reading.width > 0 ? region.width / reading.width : 1
  const best = new Map<string, PictureFind>()
  for (const found of reading.found) {
    if (!ONE_PLACE.has(found.kind)) continue
    const kept = best.get(found.id)
    if (!kept || placeRank(found) > placeRank(kept)) best.set(found.id, found)
  }
  return reading.found.flatMap((found, index) => {
    if (ONE_PLACE.has(found.kind) && best.get(found.id) !== found) return []
    const thing = named(found.kind, found.id, catalog, people)
    if (!thing) return []
    return [
      {
        key: `${found.kind}:${found.id}:${index}`,
        kind: found.kind,
        reference: thing.reference,
        box: {
          x: region.x + found.box.x * scale,
          y: region.y + found.box.y * scale,
          width: found.box.width * scale,
          height: found.box.height * scale,
        },
        sure: found.sure,
        count: found.count ?? null,
        alternatives: found.alternatives.flatMap(
          (other) => named(other.kind, other.id, catalog, people)?.reference ?? [],
        ),
        grey: found.grey === true,
        lane: found.lane ?? null,
        teamId: thing.teamId,
        ...(thing.team ? { team: thing.team } : {}),
      },
    ]
  })
}

/**
 * The things of one kind in the order the picture is read, row by row: a thing whose middle is level with a row,
 * within half the height of the things, joins that row, so a scoreboard keeps each player's items together.
 */
export function rowsOf(things: readonly PictureThing[]): PictureThing[][] {
  const middle = (thing: PictureThing) => thing.box.y + thing.box.height / 2
  const sorted = [...things].sort((a, b) => middle(a) - middle(b))
  const rows: { middle: number; things: PictureThing[] }[] = []
  for (const thing of sorted) {
    const row = rows.at(-1)
    if (row && Math.abs(middle(thing) - row.middle) <= thing.box.height / 2) {
      row.things.push(thing)
      row.middle = row.things.reduce((sum, value) => sum + middle(value), 0) / row.things.length
    } else rows.push({ middle: middle(thing), things: [thing] })
  }
  return rows.map((row) => row.things.sort((a, b) => a.box.x - b.box.x))
}

/**
 * The rows of the picture as the tray lays them out: a row of one thing beside the next row of one, so that a column of
 * spells or heroes reads as one line instead of a ladder.
 */
export function trayLines(things: readonly PictureThing[]): PictureThing[][] {
  const lines: PictureThing[][] = []
  let single = false
  for (const row of rowsOf(things)) {
    const last = lines.at(-1)
    if (row.length === 1 && single && last) last.push(row[0]!)
    else lines.push(row)
    single = row.length === 1
  }
  return lines
}

/** How many things of each kind were found, in words, such as ten heroes and thirty-one items. */
export function foundWords(things: readonly PictureThing[]): string {
  const parts = PICTURE_KINDS.flatMap(({ kind, label }) => {
    const count = things.filter((thing) => thing.kind === kind).length
    return count ? [`${count} ${label.toLocaleLowerCase("vi")}`] : []
  })
  return parts.length ? parts.join(", ") : "Không thấy gì của danh mục ván này"
}
