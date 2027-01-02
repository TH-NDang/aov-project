import type { CSSProperties } from "react"
import { useQuery } from "@tanstack/react-query"
import type { ObjectiveKind, Side } from "@aov/community-contracts"
import { MapGlyph } from "@aov/ui/components/battle-map-glyph"
import { grownAt, OBJECTIVE_GLYPHS, objectiveIcons } from "@aov/ui/lib/battle-map"
import { placeIcons, type FightPlace } from "@aov/ui/lib/fight-places"
import { battleMapQuery, TOURNAMENT_MODE } from "../lib/battle-map-api"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import "./objective-mark.css"

/** The map games are played on, in the reader's language as the reminders read it, so both share one answer. */
function useTournamentMap() {
  const { languageTag } = useStreamLocale()
  return useQuery(battleMapQuery(TOURNAMENT_MODE, languageTag))
}

/**
 * The sign of an objective taken in a game: the game's own icon of Caesar, the dragon, a tower or the base, as uploaded
 * to the Wiki's battlefield map, on a dark disc because game icons are light. Until the map is read, or where it has no
 * icon, the Wiki's drawn symbol stands on the same disc. Any other objective is a flag. Given the `side` of the team
 * that took it, the disc is ringed in that side's colour. Given the second of the game it was taken `at`, Caesar or the
 * dragon taken once it has grown (from the 8th minute, as the map says) has a gold rim inside the disc.
 */
export function ObjectiveMark({
  objective,
  size,
  side,
  at,
}: {
  objective: ObjectiveKind
  size: number
  side?: Side | null
  at?: number | null
}) {
  const map = useTournamentMap()
  const grown = useGrown()
  if (objective === "OTHER") return <StreamIcon name="flag" size={size} />
  const icon = map.data ? objectiveIcons(map.data.content, map.data.images)[objective] : undefined
  return (
    <span
      className="hub-objective"
      data-side={side ?? undefined}
      data-grown={grown(objective, at) || undefined}
      style={{ "--size": `${size + 4}px` } as CSSProperties}
      aria-hidden="true"
    >
      {icon ? <img src={icon} alt="" /> : <MapGlyph glyph={OBJECTIVE_GLYPHS[objective]} size={size - 2} />}
    </span>
  )
}

/** Whether Caesar or the dragon taken at a second of its game had grown, from when the map says it grows. */
export function useGrown() {
  const map = useTournamentMap()
  const content = map.data?.content
  return (objective: string, at: number | null | undefined) => {
    const from = grownAt(objective, content)
    return at != null && from != null && at >= from
  }
}

/** What an objective is called, as a chip names it. */
const NOUNS: Record<ObjectiveKind, readonly [string, string]> = {
  DARK_SLAYER: ["Caesar", "Dark Slayer"],
  ABYSSAL_DRAGON: ["Rồng", "Abyssal Dragon"],
  BOSS: ["Boss", "Boss"],
  TURRET: ["Trụ", "Tower"],
  BASE: ["Nhà chính", "Base"],
  OTHER: ["Mục tiêu", "Objective"],
}
/** The same of Caesar and the dragon once grown, whichever later form it was. */
const GROWN_NOUNS: Partial<Record<ObjectiveKind, readonly [string, string]>> = {
  DARK_SLAYER: ["Caesar tiến hóa", "Evolved Dark Slayer"],
  ABYSSAL_DRAGON: ["Rồng tiến hóa", "Evolved Abyssal Dragon"],
}

/** What an objective taken at a second of its game is called, as a chip names it. */
export function useObjectiveNoun() {
  const grown = useGrown()
  return (kind: ObjectiveKind, at?: number | null) => (grown(kind, at) && GROWN_NOUNS[kind]) || NOUNS[kind]
}

/**
 * The sign of a place of the battlefield where a fight happened, on the same dark disc: the game's icon of what stands
 * there (the monster of a den or a jungle, a tower of a lane, the base), or waves for the river. A jungle or a base is
 * ringed in the colour of the side it belongs to.
 */
export function PlaceMark({ place, size }: { place: FightPlace; size: number }) {
  const map = useTournamentMap()
  const icon = map.data ? placeIcons(map.data.content, map.data.images)[place.code] : undefined
  return (
    <span
      className="hub-objective"
      data-side={place.side}
      style={{ "--size": `${size + 4}px` } as CSSProperties}
      aria-hidden="true"
    >
      {icon ? (
        <img src={icon} alt="" />
      ) : place.icon === "river" ? (
        <StreamIcon name="waves" size={size - 4} />
      ) : (
        <MapGlyph glyph={place.icon.glyph} size={size - 2} />
      )}
    </span>
  )
}
