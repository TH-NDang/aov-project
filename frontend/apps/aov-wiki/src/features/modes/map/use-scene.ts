import { useMemo } from "react"
import {
  CATEGORIES,
  markers,
  placeCallouts,
  standingAt,
  standingTimes,
  type Category,
  type MapContent,
  type MapObject,
  type Marker,
  type PlacedCallout,
  type Standing,
  type TempoMoment,
} from "@aov/ui/lib/battle-map"
import { comeBy, hasCome } from "@aov/ui/lib/map-presence"
import { meetings } from "@aov/ui/lib/map-waves"
import { useWikiText } from "../../../context/wiki-context"
import type { Battle } from "./use-battle"

const ALL = new Set<Category>(CATEGORIES)
const STRUCTURES = new Set<Category>(["STRUCTURE"])

/** What the board speaks of: every place, the lanes with their roles, the soldiers on them, or a mark of the match. */
export type SceneView = "map" | "lanes" | "waves" | "tempo"

/** A marker of the map at the time shown: a big monster gives way to the one that has taken its place by then. */
function standingOf(marker: Marker, standings: readonly Standing[]): readonly Marker[] {
  if (marker.object.category !== "EPIC") return [marker]
  return standings.filter((standing) => standing.ref === marker.ref && !standing.patrol)
}

/** The last of some times that has passed, so a ticking clock changes nothing between two of them. */
const lastOf = (times: readonly number[], seconds: number) => times.filter((at) => at <= seconds).at(-1) ?? 0

/** What stands on the board at the time shown, and the notes over it. */
export function useScene({
  content,
  battle: { lanes, fallen },
  view,
  time,
  everything,
  moment,
  chosen,
}: {
  content: MapContent
  battle: Battle
  view: SceneView
  /** The time of the match the board shows, or null for none in particular. */
  time: number | null
  /** Shows what is still to come as well. */
  everything: boolean
  /** The open mark of the match. */
  moment: TempoMoment | null
  /** An object the reader has opened, which stands whatever the time is. */
  chosen: MapObject | null
}) {
  const text = useWikiText()
  const places = useMemo(() => markers(content, ALL), [content])
  const structures = useMemo(() => markers(content, STRUCTURES), [content])
  const ages = useMemo(() => standingTimes(content), [content])
  const starts = useMemo(
    () => [...new Set(content.objects.map((object) => object.firstSpawn?.seconds ?? 0))].sort((a, b) => a - b),
    [content],
  )
  const age = time == null ? null : lastOf(ages, time)
  /** The time by which a thing must have come to be shown, or null when all of them are. */
  const by = everything ? null : lastOf(starts, time ?? 0)
  const monster = chosen?.category === "EPIC" ? chosen : null

  const standings = useMemo(() => {
    const all = standingAt(content, age, monster, by == null)
    if (by == null) return all
    const come = new Set(comeBy(all, by))
    return all.filter((standing) => come.has(standing) || (monster && standing.forms.includes(monster)))
  }, [content, age, by, monster])

  const callouts = useMemo((): PlacedCallout[] => {
    if (view === "tempo") return placeCallouts(content, moment?.callouts ?? [], standings)
    if (view !== "waves") return []
    return meetings(lanes, fallen).map(({ x, y, ahead }) => ({
      ref: null,
      x,
      y,
      label: ahead
        ? ahead === "BLUE"
          ? text("Lính xanh ép tới đây", "Blue pushes to here")
          : text("Lính đỏ ép tới đây", "Red pushes to here")
        : text("Lính gặp nhau", "Minions meet"),
    }))
  }, [view, content, moment, standings, lanes, fallen, text])

  const absent = useMemo(() => {
    if (by == null) return fallen
    // What a note of the open mark speaks of stands, even when it is about to come.
    const kept = new Set(callouts.map(({ ref }) => ref))
    const waiting = places.filter(
      (place) => !hasCome(place, by, lanes, fallen) && place.object !== chosen && !kept.has(place.ref),
    )
    return new Set([...fallen, ...waiting.map(({ ref }) => ref)])
  }, [by, places, lanes, fallen, chosen, callouts])

  const drawn = useMemo(() => {
    if (view === "lanes" || view === "waves") return structures
    const there = places.filter(
      ({ ref, object }) => object.category === "EPIC" || object.category === "STRUCTURE" || !absent.has(ref),
    )
    return [...there.flatMap((marker) => standingOf(marker, standings)), ...standings.filter(({ patrol }) => patrol)]
  }, [view, structures, places, absent, standings])

  return { standings, callouts, absent, drawn }
}
