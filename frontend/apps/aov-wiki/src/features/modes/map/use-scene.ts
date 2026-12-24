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
import type { Ground } from "@aov/ui/lib/map-grounds"
import { meetings, opened, type Meeting, type WaveLane } from "@aov/ui/lib/map-waves"
import { useWikiText } from "../../../context/wiki-context"
import { countLayers, layerOf } from "./map-layer-model"
import type { Battle } from "./use-battle"

const ALL = new Set<Category>(CATEGORIES)
const NOTHING: ReadonlySet<string> = new Set()

/** What the board speaks of: every place, the lanes with their roles, or a mark of the match. */
export type SceneView = "map" | "lanes" | "tempo"

/** A marker of the map at the time shown: a big monster gives way to the one that has taken its place by then. */
function standingOf(marker: Marker, standings: readonly Standing[]): readonly Marker[] {
  if (marker.object.category !== "EPIC") return [marker]
  return standings.filter((standing) => standing.ref === marker.ref && !standing.patrol)
}

/** The last of some times that has passed, so a ticking clock changes nothing between two of them. */
const lastOf = (times: readonly number[], seconds: number) => times.filter((at) => at <= seconds).at(-1) ?? 0

/** What the note at a meeting place says: who comes that far, and to which tower or base. */
function wordsOf({ lane, ahead, tower }: Meeting, fallen: ReadonlySet<string>): readonly [vi: string, en: string] {
  if (!ahead) return ["Lính gặp nhau", "Minions meet"]
  const [vi, en, theirs, their] =
    ahead === "BLUE" ? (["Lính xanh", "Blue", "đỏ", "red"] as const) : (["Lính đỏ", "Red", "xanh", "blue"] as const)
  if (!tower) return [`${vi} tới nhà ${theirs}`, `${en} reaches the ${their} base`]
  const name = tower.object.name.toLowerCase()
  if (!fallen.has(tower.ref)) return [`${vi} tới ${name} ${theirs}`, `${en} reaches the ${their} ${name}`]
  return opened(lane, ahead === "BLUE" ? "RED" : "BLUE", fallen)
    ? [`${vi} siêu cấp ép tới đây`, `${en} super minions push to here`]
    : [`${vi} ép tới đây`, `${en} pushes to here`]
}

/** What stands on the board at the time shown, and the notes over it. */
export function useScene({
  content,
  battle: { lanes, fallen, clearers },
  grounds,
  view,
  time,
  everything,
  hidden,
  moment,
  chosen,
  patrols,
  meets,
}: {
  content: MapContent
  battle: Battle
  /** Every lane and area of the map as ground. */
  grounds: readonly Ground[]
  view: SceneView
  /** The time of the match the board shows, or null for none in particular. */
  time: number | null
  /** Shows what is still to come as well. */
  everything: boolean
  /** The layers the reader has turned off, see `layerOf`. */
  hidden: ReadonlySet<string>
  /** The open mark of the match. */
  moment: TempoMoment | null
  /** An object the reader has opened, which stands whatever the time is and whatever is turned off. */
  chosen: MapObject | null
  /** The reader has opened a monster on its way, so it walks whatever the time is. */
  patrols: boolean
  /** The lanes that get a note where the soldiers of the two sides meet. */
  meets: readonly WaveLane[]
}) {
  const text = useWikiText()
  const places = useMemo(() => markers(content, ALL), [content])
  const ages = useMemo(() => standingTimes(content), [content])
  const starts = useMemo(
    () => [...new Set(content.objects.map((object) => object.firstSpawn?.seconds ?? 0))].sort((a, b) => a - b),
    [content],
  )
  const age = time == null ? null : lastOf(ages, time)
  /** The time by which a thing must have come to be shown, or null when all of them are. */
  const by = everything ? null : lastOf(starts, time ?? 0)
  const monster = chosen?.category === "EPIC" ? chosen : null

  /** The big monsters by now, whatever the reader has turned off. */
  const all = useMemo(() => {
    const now = standingAt(content, age, monster, { everything: by == null, patrols: by == null || patrols })
    if (by == null) return now
    const come = new Set(comeBy(now, by))
    return now.filter((standing) => come.has(standing) || standing.patrol || standing.forms.includes(monster!))
  }, [content, age, by, monster, patrols])
  /** The same, but while all of them show at once a monster turned off leaves its pit to the next one. */
  const coming = useMemo(() => {
    if (by != null) return all
    const without = new Set(hidden)
    if (monster) without.delete(monster.family ?? monster.code)
    return standingAt(content, age, monster, { everything: true, without })
  }, [content, age, by, all, monster, hidden])

  const callouts = useMemo((): PlacedCallout[] => {
    if (view === "tempo") return placeCallouts(content, moment?.callouts ?? [], coming)
    return meetings(meets, fallen, clearers).map((meeting) => ({
      ref: null,
      x: meeting.x,
      y: meeting.y,
      label: text(...wordsOf(meeting, fallen)),
    }))
  }, [view, content, moment, coming, meets, fallen, clearers, text])

  /** Whether the reader has turned a marker off. What is open or what a note speaks of stays. */
  const isOff = useMemo(() => {
    const kept = new Set(callouts.map(({ ref }) => ref))
    return (marker: Marker) => {
      const layer = layerOf(marker)
      const forms = "forms" in marker ? marker.forms : undefined
      const its = !!chosen && (forms ?? [marker.object]).includes(chosen)
      const open = "patrol" in marker ? patrols || (by != null && its) : its
      return !!layer && hidden.has(layer) && !open && !kept.has(marker.ref)
    }
  }, [callouts, hidden, chosen, patrols, by])

  const standings = useMemo(() => coming.filter((standing) => !isOff(standing)), [coming, isOff])

  /** What has yet to come, but not what a note speaks of, even when it is about to come. */
  const waiting = useMemo(() => {
    if (by == null) return NOTHING
    const kept = new Set(callouts.map(({ ref }) => ref))
    const late = places.filter(
      (place) => !hasCome(place, by, lanes, fallen) && place.object !== chosen && !kept.has(place.ref),
    )
    return new Set(late.map(({ ref }) => ref))
  }, [by, places, lanes, fallen, chosen, callouts])

  /** The towers in ruins, unless the towers are turned off. */
  const ruins = useMemo(() => {
    const off = new Set(places.filter(isOff).map(({ ref }) => ref))
    return off.size ? new Set([...fallen].filter((ref) => !off.has(ref))) : fallen
  }, [places, isOff, fallen])

  /** The places whose figure is off the board: fallen, still to come or turned off. */
  const absent = useMemo(
    () => new Set([...fallen, ...waiting, ...places.filter(isOff).map(({ ref }) => ref)]),
    [fallen, waiting, places, isOff],
  )

  /** The markers by now, those turned off among them. */
  const there = useMemo(() => {
    const now = places.filter(({ ref, object }) => object.category === "EPIC" || !waiting.has(ref))
    return [...now.flatMap((marker) => standingOf(marker, coming)), ...coming.filter(({ patrol }) => patrol)]
  }, [places, waiting, coming])
  const drawn = useMemo(
    () => there.filter((marker) => !isOff(marker) && (view !== "lanes" || marker.object.category === "STRUCTURE")),
    [there, isOff, view],
  )
  const counts = useMemo(() => {
    const each = new Map([...there, ...all].map((marker) => [marker.ref, marker]))
    return countLayers(
      [...each.values()].filter(({ ref }) => !fallen.has(ref)),
      grounds,
    )
  }, [there, all, fallen, grounds])

  return { standings, callouts, absent, ruins, drawn, counts }
}
