import { gamesToScore, isScored, SCORED_AXES, type LaneField, type LaneMember, type PlayerAxis } from "./lane-field.ts"
import type { Place } from "./peer-places.ts"
import { killShareTold, paceTold, scoreParts, type Told } from "./score-words.ts"
import { LANE_PLAYERS } from "./standing.ts"

type Say = (vi: string, en: string) => string
type Words = readonly [string, string]

/**
 * How each axis is called round the chart, where further out is always better, what its figure is out of, and how one
 * who stands out in it or falls short in it is told.
 */
const AXIS_WORDS: Record<PlayerAxis, { name: Words; unit: Words; strong: Words; weak: Words }> = {
  kills: {
    name: ["Hạ gục", "Kills"],
    unit: ["mỗi ván", "a game"],
    strong: ["hạ gục nhiều", "many kills"],
    weak: ["hạ gục ít", "few kills"],
  },
  dealt: {
    name: ["Sát thương", "Damage"],
    unit: ["mỗi phút", "a minute"],
    strong: ["gây nhiều sát thương", "high damage"],
    weak: ["gây ít sát thương", "low damage"],
  },
  involved: {
    name: ["Tham gia", "Taking part"],
    unit: ["hạ gục của đội", "of the team's kills"],
    strong: ["góp mặt ở nhiều pha hạ gục", "in on most of the team's kills"],
    weak: ["ít góp mặt ở các pha hạ gục", "in on few of the team's kills"],
  },
  deaths: {
    name: ["Ít chết", "Few deaths"],
    unit: ["lần chết mỗi ván", "deaths a game"],
    strong: ["ít chết", "few deaths"],
    weak: ["chết nhiều", "many deaths"],
  },
  taken: {
    name: ["Chịu đòn", "Damage taken"],
    unit: ["mỗi phút", "a minute"],
    strong: ["chịu đòn nhiều", "takes much damage"],
    weak: ["chịu đòn ít", "takes little damage"],
  },
}

export const axisName = (axis: PlayerAxis, text: Say) => text(...AXIS_WORDS[axis].name)
export const axisUnit = (axis: PlayerAxis, text: Say) => text(...AXIS_WORDS[axis].unit)

const tenths = (value: number, languageTag: string) =>
  value.toLocaleString(languageTag, { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** A figure of an axis as it is written: with one decimal, whole, or a percentage; a dash where nobody knows it. */
export function axisFigure(axis: PlayerAxis, value: number | null, languageTag: string): string {
  if (value == null) return "–"
  if (axis === "involved") return value.toLocaleString(languageTag, { style: "percent", maximumFractionDigits: 0 })
  return axis === "kills" || axis === "deaths"
    ? tenths(value, languageTag)
    : Math.round(value).toLocaleString(languageTag)
}

/** A score, or the place an axis gives, from 1 to 10. */
export const scoreFigure = (score: number, languageTag: string) => tenths(score, languageTag)

/** What a figure of a member means and how it comes from the counts. */
export function axisTold({ tally }: LaneMember, axis: PlayerAxis, text: Say, languageTag: string): Told | null {
  if (axis === "dealt" || axis === "taken") return paceTold(tally, axis, text, languageTag)
  if (axis === "involved") return killShareTold(tally, text, languageTag)
  return scoreParts(tally, text, languageTag).find(({ key }) => key === axis)?.told ?? null
}

/** A place in short: "No. 2". */
export const placeText = ({ rank }: Place, text: Say) => text(`hạng ${rank}`, `No. ${rank}`)

/** A place among the players of a lane: "No. 2 of 17 junglers". */
export const lanePlaceText = ({ rank, of }: Place, { lane }: Pick<LaneField, "lane">, text: Say) =>
  text(`Hạng ${rank} trong ${of} ${LANE_PLAYERS[lane][0]}`, `No. ${rank} of ${of} ${LANE_PLAYERS[lane][1]}`)

/** What an axis of the chart tells: the place it gives in the lane, then the figure it comes from. */
export function axisPlaceTold(
  member: LaneMember,
  axis: PlayerAxis,
  field: Pick<LaneField, "lane">,
  text: Say,
  languageTag: string,
): Told | null {
  const place = member.places[axis]
  if (!place) return null
  return { label: lanePlaceText(place, field, text), line: axisTold(member, axis, text, languageTag)?.label ?? "" }
}

/** Who the places of a lane are among: "places among 17 junglers with at least 5 games". */
export function fieldNote({ lane, members }: LaneField, games: number, text: Say) {
  const least = gamesToScore(games)
  return text(
    `hạng trong ${members.length} ${LANE_PLAYERS[lane][0]}, từ ${least} ván`,
    `places among ${members.length} ${LANE_PLAYERS[lane][1]} with ${least} games or more`,
  )
}

/** What a score is the average of, so a reader can work it out again. */
export function scoreTold(member: LaneMember, field: Pick<LaneField, "lane">, text: Say, languageTag: string): Told {
  const parts = SCORED_AXES.map(
    (axis) => `${axisName(axis, text).toLowerCase()} ${tenths(member.places[axis]!.level, languageTag)}`,
  )
  return { label: lanePlaceText(member.score, field, text), line: `(${parts.join(" + ")}) ÷ ${parts.length}` }
}

/** How the scores are given, for the reader who asks. */
export const scoreRule = (text: Say) =>
  text(
    "Mỗi mục từ 1 đến 10: hơn càng nhiều người cùng đường thì càng cao. Điểm là trung bình của bốn mục, chịu đòn chỉ để xem.",
    "Each part runs from 1 to 10: the more players of the lane one is ahead of, the higher. The score is the average of four parts; damage taken is only shown.",
  )

/** What a player stands out or falls short in, in words, joined: "few deaths, high damage". */
export const standoutText = (axes: PlayerAxis[], way: "strong" | "weak", text: Say) =>
  axes.map((axis) => text(...AXIS_WORDS[axis][way])).join(", ")

/** The words under the name of an axis that the score leaves out. */
export const unscoredText = (axis: PlayerAxis, text: Say) => (isScored(axis) ? null : text("chỉ để xem", "only shown"))
