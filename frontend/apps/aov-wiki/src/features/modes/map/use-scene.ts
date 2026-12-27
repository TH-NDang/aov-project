import { useMemo } from "react"
import {
  CATEGORIES,
  familyOf,
  isRandom,
  laterAt,
  markers,
  placeCallouts,
  refOf,
  standingAt,
  standingTimes,
  type Category,
  type MapContent,
  type MapObject,
  type MapPoint,
  type Marker,
  type PlacedCallout,
  type Standing,
  type TempoMoment,
} from "@aov/ui/lib/battle-map"
import { settled, type Draw } from "@aov/ui/lib/map-draw"
import type { LaneFight } from "@aov/ui/lib/map-fights"
import { comeBy, hasCome } from "@aov/ui/lib/map-presence"
import { guards, shooters } from "@aov/ui/lib/map-waves"
import { useWikiText } from "../../../context/wiki-context"
import { countLayers, layerOf, type Named } from "./map-layer-model"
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

/** What a note says at each place a random monster may come to. */
const EITHER: Named = ["Có thể ra ở đây", "It may spawn here"]
const OR: Named = ["Hoặc ở đây", "Or here"]

/** The notes on the fights of a lane: each has its ring, and one says how far those who push come. */
function notesOf(
  { lane, ahead, meets, comes, guard, under, shot }: LaneFight,
  fallen: ReadonlySet<string>,
  text: (vi: string, en: string) => string,
): PlacedCallout[] {
  const [deepest, ...rest] = meets
  if (!deepest) return []
  const ring = ({ x, y }: MapPoint, label = ""): PlacedCallout => ({ ref: null, x, y, label, fight: true })
  if (!ahead) {
    const covered = guards([lane], fallen).some(({ covers: [from, to] }) => deepest.at >= from && deepest.at <= to)
    return [
      ring(
        deepest,
        covered
          ? text("Gặp trong tầm trụ", "They meet in tower range")
          : text("Gặp ngoài tầm trụ", "They meet out of tower range"),
      ),
    ]
  }
  const [vi, en, theirs, their] =
    ahead === "BLUE" ? (["xanh", "Blue", "đỏ", "red"] as const) : (["đỏ", "Red", "xanh", "blue"] as const)
  if (!guard) return [ring(deepest)]
  const others = rest.map((place) => ring(place))
  // What they come up to has its reach drawn round it, so nothing rings it.
  const at = (label: string): PlacedCallout => ({
    ref: guard.ref,
    plain: true,
    x: guard.x,
    y: guard.y,
    label,
    fight: true,
  })
  const apart = Math.abs(guard.at - deepest.at) > guard.reach
  if (guard.object.glyph !== "TOWER")
    return [
      at(text(`Lính ${vi} tới nhà ${theirs}`, `${en} reaches the ${their} base`)),
      ...(apart ? [ring(deepest), ...others] : others),
    ]
  if (under) return [at(text(`Lính ${vi} giao trong trụ`, `${en} fights under the tower`)), ...others]
  if (shot && Math.abs(comes.at - deepest.at) > guard.reach)
    return [at(text(`Lính ${vi} vào tầm trụ`, `${en} comes in tower range`)), ring(deepest), ...others]
  return [ring(deepest, text(`Lính ${vi} giao trước trụ`, `${en} fights before the tower`)), ...others]
}

/** A note of a mark once the game has picked: it names who has come, or says that its place was the other choice. */
function pickedOut(
  callout: PlacedCallout,
  { head, form, spot }: Draw,
  standings: readonly Standing[],
  text: (vi: string, en: string) => string,
): PlacedCallout {
  const stands = standings.find(({ ref, object }) => ref === callout.ref && object === head)
  // On its way it passes the notes of its gates, so its name must do.
  if (stands?.patrol) return { ...callout, label: form.name }
  if (stands) return { ...callout, label: text(`${form.name} ra ở đây`, `${form.name} spawns here`) }
  const isIts = head.positions.some(({ key }) => key !== spot.key && callout.ref === refOf(head.code, key))
  return isIts ? { ...callout, ref: null, label: text(...OR), other: true } : callout
}

/** What stands on the board at the time shown, and the notes over it. */
export function useScene({
  content,
  battle: { lanes, fallen, lost },
  view,
  time,
  everything,
  hidden,
  moment,
  draw,
  chosen,
  patrols,
  fights,
}: {
  content: MapContent
  battle: Battle
  view: SceneView
  /** The time of the match the board shows, or null for none in particular. */
  time: number | null
  /** Shows what is still to come as well. */
  everything: boolean
  /** The layers the reader has turned off, see `layerOf`. */
  hidden: ReadonlySet<string>
  /** The open mark of the match. */
  moment: TempoMoment | null
  /** What the game has picked in the match shown, where it picks at random. */
  draw: Draw | null
  /** An object the reader has opened, which stands whatever the time is and whatever is turned off. */
  chosen: MapObject | null
  /** The reader has opened a monster on its way, so it walks whatever the time is. */
  patrols: boolean
  /** The fights of the lanes that get a note. */
  fights: readonly LaneFight[]
}) {
  const text = useWikiText()
  const places = useMemo(() => markers(content, ALL), [content])
  const ages = useMemo(() => standingTimes(content), [content])
  /** The seconds at which something comes or leaves. */
  const turns = useMemo(() => {
    const times = content.objects.flatMap(({ firstSpawn, leaves }) => [firstSpawn?.seconds ?? 0, leaves?.seconds ?? 0])
    return [...new Set(times)].sort((a, b) => a - b)
  }, [content])
  const age = time == null ? null : lastOf(ages, time)
  /** The time at which a thing must be there to be shown, or null when all of them are. */
  const by = everything ? null : lastOf(turns, time ?? 0)
  const monster = chosen?.category === "EPIC" ? chosen : null
  // At a time of the match the pick has been made; who reads the card of one of its kinds sees that one come.
  const pick = useMemo(() => {
    if (!draw || age == null || age < (draw.head.firstSpawn?.seconds ?? 0)) return null
    return monster && familyOf(content, draw.head).includes(monster) ? { ...draw, form: monster } : draw
  }, [content, draw, age, monster])

  /** The big monsters by now, whatever the reader has turned off. */
  const all = useMemo(() => {
    const either = standingAt(content, age, monster, { everything: by == null, patrols: by == null || patrols })
    const now = pick ? settled(either, pick, age!) : either
    if (by == null) return now
    const come = new Set(comeBy(now, by))
    return now.filter((standing) => come.has(standing) || standing.patrol || standing.forms.includes(monster!))
  }, [content, age, by, monster, patrols, pick])
  /** The same, but while all of them show at once a monster turned off leaves its pit to the next one. */
  const coming = useMemo(() => {
    if (by != null) return all
    const without = new Set(hidden)
    if (monster) without.delete(monster.family ?? monster.code)
    const either = standingAt(content, age, monster, { everything: true, without })
    return pick ? settled(either, pick, age!) : either
  }, [content, age, by, all, monster, hidden, pick])

  const callouts = useMemo((): PlacedCallout[] => {
    if (view === "tempo") {
      const placed = placeCallouts(content, moment?.callouts ?? [], coming)
      return pick ? placed.map((callout) => pickedOut(callout, pick, coming, text)) : placed
    }
    if (monster) {
      if (pick?.form === monster && coming.some(({ object, patrol }) => object === pick.head && !patrol))
        return pick.head.positions.map((spot) => {
          const here = spot.key === pick.spot.key
          const label = text(...(here ? EITHER : OR))
          return { ref: here ? refOf(pick.head.code, spot.key) : null, x: spot.x, y: spot.y, label, other: !here }
        })
      const its = coming.filter(({ forms, patrol }) => !patrol && forms.includes(monster))
      its.sort((a, b) => a.spot.x - b.spot.x)
      if (its.length < 2 || !isRandom(content, its[0]!.object)) return []
      return its.map(({ ref, spot }, index) => ({
        ref,
        x: spot.x,
        y: spot.y,
        label: text(...(index ? OR : EITHER)),
      }))
    }
    const down = lanes.flatMap(({ bases }) => (lost?.base && bases[lost.base]) || [])[0]
    if (down) {
      const { ref, x, y, side } = down
      const label =
        side === "RED"
          ? text("Nhà đỏ hết máu, xanh thắng", "Blue wins")
          : text("Nhà xanh hết máu, đỏ thắng", "Red wins")
      return [{ ref, plain: true, x, y, label }]
    }
    const notes = fights.flatMap((fight) => notesOf(fight, fallen, text))
    // The lanes end at one base, which needs one note.
    return notes.filter(({ ref }, index) => !ref || notes.findIndex((note) => note.ref === ref) === index)
  }, [view, content, moment, coming, monster, pick, fights, lanes, fallen, lost, text])

  /** Whether the reader has turned a marker off. What is open or what a note speaks of stays. */
  const isOff = useMemo(() => {
    const kept = new Set(callouts.map(({ ref }) => ref))
    return (marker: Marker) => {
      const off = hidden.has(layerOf(marker)) && !kept.has(marker.ref)
      const its = !!chosen && (marker.forms ?? [marker.object]).includes(chosen)
      const patrol = "patrol" in marker ? (marker as Standing).patrol : null
      if (!patrol) return off && !its
      // One the reader looks at in its pits is not on its way as well before it sets out.
      if (its && !patrols && (age ?? 0) < patrol.seconds) return true
      return off && !patrols && !(by != null && its)
    }
  }, [callouts, hidden, chosen, patrols, by, age])

  /** The random monsters that come later to a pit something else holds, while everything shows at once. */
  const later = useMemo(() => (by == null ? laterAt(content, coming, age) : []), [content, coming, age, by])
  const standings = useMemo(() => [...coming, ...later].filter((standing) => !isOff(standing)), [coming, later, isOff])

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

  /** The places whose figure is off the board: fallen, still to come, turned off or changed to a later form. */
  const absent = useMemo(() => {
    const changed = standings.filter(({ object, forms }) => !forms.includes(object))
    return new Set([...fallen, ...waiting, ...[...places.filter(isOff), ...changed].map(({ ref }) => ref)])
  }, [fallen, waiting, places, isOff, standings])

  /** The markers by now, those turned off among them. */
  const there = useMemo(() => {
    const now = places.filter(({ ref, object }) => object.category === "EPIC" || !waiting.has(ref))
    return [...now.flatMap((marker) => standingOf(marker, coming)), ...coming.filter(({ patrol }) => patrol)]
  }, [places, waiting, coming])
  const drawn = useMemo(
    () =>
      [...there, ...later].filter(
        (marker) => !isOff(marker) && (view !== "lanes" || marker.object.category === "STRUCTURE"),
      ),
    [there, later, isOff, view],
  )
  const guns = useMemo(() => shooters(lanes, fallen), [lanes, fallen])
  const counts = useMemo(() => {
    const each = new Map([...there, ...all].map((marker) => [marker.ref, marker]))
    return countLayers(
      content,
      [...each.values()].filter(({ ref }) => !fallen.has(ref)),
      guns.length,
    )
  }, [content, there, all, fallen, guns])

  return { standings, callouts, absent, ruins, drawn, counts, guns }
}
