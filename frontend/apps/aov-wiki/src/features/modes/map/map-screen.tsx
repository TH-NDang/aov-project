import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router"
import {
  centre,
  familyOf,
  momentAt,
  objectsIn,
  resolveRef,
  timelineEnd,
  type MapPoint,
  type Resolved,
  type Standing,
  type TempoMoment,
} from "@aov/ui/lib/battle-map"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { WikiShareButton } from "../../../components/wiki-share-button"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { PublicMap } from "../mode-api"
import { MapBoard, type MapBoardHandle } from "./map-board"
import { MapCard } from "./map-card"
import { MapCodex } from "./map-codex"
import { DETAILS_NAME, MapDetails } from "./map-details"
import { MapFilter, type Shown } from "./map-filter"
import { MapReminder } from "./map-parts"
import { MapReader, nameOf } from "./map-reader"
import { MapTimeline, MomentText } from "./map-timeline"
import { MapWaves } from "./map-waves"
import { looksOf, type MapLook } from "./relief/load-relief"
import { rounded } from "./relief/relief-light"
import type { ReliefView } from "./relief/relief-view"
import { useBattle } from "./use-battle"
import { SAMPLE, useMarchOf } from "./use-march"
import { useMatchClock } from "./use-match-clock"
import { useScene } from "./use-scene"
import "./map-screen.css"

/** The names of the looks the board can take. */
const LOOK_NAMES: Record<MapLook, readonly [string, string]> = {
  photo: ["Ảnh trong game", "In-game picture"],
  model: ["Mô hình 3D", "3D model"],
  flat: ["Bản vẽ", "Drawing"],
}

/** Where the board looks for a chosen place, a monster on patrol on its way, or null when it stands nowhere. */
function pointOf(chosen: Resolved, standings: readonly Standing[]): MapPoint | null {
  if (chosen.kind === "area") return centre(chosen.area.outline)
  if (chosen.kind === "lane") return chosen.lane.positions[0] ?? chosen.lane.path[0] ?? null
  const walker = standings.find(({ patrol, object }) => patrol && object === chosen.head)
  return chosen.spot ?? walker?.spot ?? chosen.head.positions[0] ?? null
}

/**
 * The whole map on one page with one scroll: what the board shows, the board over the whole width with the match as a
 * line under it, then every kind of place. A place pressed on the board opens over the board, beside it; an entry of
 * the list opens over the list with a small map, so in both cases the page stays where the reader is.
 */
export function MapScreen({ code, map }: { code: string; map: PublicMap }) {
  const { href } = useWikiContext()
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  const [params, setParams] = useSearchParams()
  const { content, images } = map
  const [showAreas, setShowAreas] = useState(false)
  const [kind, setKind] = useState<Shown>("ALL")
  // Until the reader says otherwise, everything shows while no time of the match is, and only what has come after that.
  const [everything, setEverything] = useState<boolean | null>(null)
  const battle = useBattle(content)
  const [reminder, setReminder] = useState<TempoMoment | null>(null)
  // The object the codex points at, lit on the board.
  const [glow, setGlow] = useState<string | null>(null)
  // Whether the open place was chosen in the list, so its text opens there and not over the board.
  const [reading, setReading] = useState(false)
  const looks = useMemo(() => looksOf(content), [content])
  const [look, setLook] = useState<MapLook>(looks[0]!)
  const [plan, setPlan] = useState<string | null>(null)
  const end = timelineEnd(content.tempo)

  const at = params.get("at")
  const chosen = resolveRef(content, at)
  const onBoard = chosen && !reading ? chosen : null
  const moment = content.tempo.find((candidate) => String(candidate.seconds) === params.get("t")) ?? null

  const update = useCallback(
    (changes: Record<string, string | null>) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          for (const [key, value] of Object.entries(changes)) {
            if (value == null) next.delete(key)
            else next.set(key, value)
          }
          return next
        },
        { replace: true, preventScrollReset: true },
      ),
    [setParams],
  )

  // Links from when the lanes had a choice of their own and the parts a name in the address.
  const oldLane = params.get("lane")
  const oldTab = params.get("tab")
  useEffect(() => {
    if (oldLane == null && oldTab == null) return
    update({ tab: null, lane: null, ...(oldLane && !at ? { at: oldLane } : {}) })
  }, [oldLane, oldTab, at, update])

  const matchClock = useMatchClock(content.tempo, end, (reached) => {
    // The soldiers stay in view while they walk; the line under the board says which mark they pass.
    if (kind === "MINION" && !chosen) return
    update({ t: String(reached.seconds) })
    // The mark opens by itself; while a place is being read instead, a note on the board says so.
    setReminder(chosen ? reached : null)
  })
  useEffect(() => {
    if (!reminder) return
    const timer = window.setTimeout(() => setReminder(null), 7000)
    return () => window.clearTimeout(timer)
  }, [reminder])

  const board = useRef<MapBoardHandle>(null)
  const anchor = useRef<HTMLSpanElement>(null)
  const [stage, setStage] = useState<HTMLElement | null>(null)
  const opener = useRef<HTMLElement | null>(null)
  // How the reader looked at the map before a place brought it closer.
  const before = useRef<ReliefView | null>(null)

  const open = (ref: string) => {
    if (!chosen) opener.current = document.activeElement as HTMLElement | null
    setReading(false)
    update({ at: ref })
    if (!compact || !stage) return
    // The drawer covers the lower half of a phone, so the board moves up under the header.
    stage.scrollIntoView({ block: "start", behavior: "smooth" })
  }
  const close = () => {
    setReading(false)
    update({ at: null })
    if (before.current && !reading) board.current?.back(before.current)
    before.current = null
    if (opener.current?.isConnected) opener.current.focus({ preventScroll: true })
  }
  const openFromList = (ref: string) => {
    if (!chosen) opener.current = document.activeElement as HTMLElement | null
    setReading(true)
    update({ at: ref })
  }
  const showOnBoard = () => {
    setReading(false)
    stage?.scrollIntoView({ block: "start", behavior: "smooth" })
  }
  const closeMoment = () => update({ t: null })

  /** A place lights itself, a lane its road and an open mark the places it speaks of; otherwise the kinds decide. */
  const lane = onBoard?.kind === "lane" ? onBoard.lane : null
  const soldier = onBoard?.kind === "object" && onBoard.object.category === "MINION"
  const view =
    lane || (!onBoard && !moment && kind === "LANES")
      ? "lanes"
      : !onBoard && moment
        ? "tempo"
        : kind === "MINION" && (!onBoard || soldier)
          ? "waves"
          : "map"
  const area = onBoard?.kind === "area" ? onBoard.area : null
  // A later form has no place of its own: the board points at its family's.
  const selected = onBoard?.kind === "object" && !onBoard.spot ? onBoard.head.code : onBoard ? at : null
  const shownMoment = view === "tempo" ? moment : null

  // The time the board shows: that of the open mark, else of the match clock once it has run. A running clock carries on
  // from the mark it has opened by itself.
  const { running, seconds } = matchClock
  const carried = running && !!moment && momentAt(content.tempo, seconds) === moment
  const time = moment && !carried ? moment.seconds : seconds > 0 || running ? seconds : null
  const showsAll = everything ?? time == null
  const { standings, callouts, absent, drawn } = useScene({
    content,
    battle,
    view,
    time,
    everything: showsAll,
    moment: shownMoment,
    chosen: onBoard?.kind === "object" ? onBoard.object : null,
  })
  const place = onBoard ? pointOf(onBoard, standings) : null
  const placeX = place?.x
  const placeY = place?.y
  useEffect(() => {
    if (placeX == null || placeY == null) return
    before.current ??= board.current?.view() ?? null
    // Left of the middle on a wide screen, where the card opens to the right; high on a phone, above the drawer.
    const spot = compact ? { x: 0.5, y: 0.42 } : { x: placeX > 70 ? 0.6 : 0.4, y: 0.52 }
    board.current?.show({ x: placeX, y: placeY }, spot, compact ? 1.9 : 1.6)
  }, [placeX, placeY, compact])

  const march = useMarchOf(content, battle, time, showsAll, running && (!moment || carried) ? matchClock : null)

  // A monster shows its way while it walks on the board, and when it is open whatever the time.
  const monster = onBoard?.kind === "object" && onBoard.object.category === "EPIC" ? onBoard.object : null
  const opened = monster && familyOf(content, monster)[0]?.patrol
  const walker = standings.find((standing) => standing.patrol)
  const patrol = opened ?? walker?.patrol ?? null
  const walks = time != null && walker?.certain

  const route = useMemo(() => (patrol && patrol.path.length > 1 ? rounded(patrol.path) : null), [patrol])

  const calledOut = new Set(callouts.map((callout) => callout.ref))
  const inArea = area && new Set(objectsIn(content, area).map((found) => found.code))
  const faint = ({ ref, object }: (typeof drawn)[number]) => {
    if (view === "lanes") return true
    if (view === "waves") return false
    if (view === "tempo") return !calledOut.has(ref)
    if (inArea) return !inArea.has(object.code)
    return kind !== "ALL" && object.category !== kind && selected !== ref && selected !== object.code
  }

  /** Brings the board back to its places, when a lane, an area or a mark has lit it another way. */
  const showPlaces = () => {
    if (onBoard || moment) update({ at: null, t: null })
    before.current = null
  }

  // The soldiers walk as soon as they are looked at, unless the reader has a time of their own on the clock.
  const [walking, setWalking] = useState(false)
  const showKind = (next: Shown) => {
    setKind(next)
    showPlaces()
    if (next === "MINION" && !running && !seconds) {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return matchClock.seek(SAMPLE)
      matchClock.setSpeed(10)
      matchClock.toggle()
      setWalking(true)
    } else if (walking) {
      if (running) matchClock.toggle()
      setWalking(false)
    }
  }

  const words = shownMoment && <MomentText moment={shownMoment} onClose={compact ? undefined : closeMoment} />
  const waves = view === "waves" && (
    <MapWaves
      lines={compact}
      content={content}
      images={images}
      battle={battle}
      seconds={march.seconds ?? seconds}
      onPick={open}
    />
  )
  const lookSwitch = looks.length > 1 && (
    <div className="wiki-map-looks" role="group" aria-label={text("Kiểu bản đồ", "Map style")}>
      {looks.map((each) => (
        <button type="button" key={each} aria-pressed={look === each} onClick={() => setLook(each)}>
          {text(...LOOK_NAMES[each])}
        </button>
      ))}
    </div>
  )
  return (
    <div className="wiki-map-page">
      <header className="wiki-map-heading">
        <h1>{content.name || text("Bản đồ", "Map")}</h1>
        <Link to={href(`/modes/${encodeURIComponent(code)}`)}>{map.modeName}</Link>
        <WikiShareButton worded />
        {!compact && lookSwitch}
      </header>
      <MapFilter
        content={content}
        images={images}
        shown={lane ? "LANES" : area || view === "tempo" ? null : kind}
        onShow={showKind}
        areas={showAreas}
        onAreas={setShowAreas}
      />
      <div className="wiki-map-stage" ref={setStage} data-waves={view === "waves" || undefined}>
        <div className="wiki-map-stage-board">
          <MapBoard
            ref={board}
            code={code}
            look={look}
            content={content}
            images={images}
            markers={drawn}
            standings={standings}
            absent={absent}
            march={march}
            selected={lane ? lane.code : selected}
            onPick={(ref) => {
              if (view === "waves") return battle.press(ref)
              return ref === at || ref === selected ? close() : open(ref)
            }}
            onGround={() => (onBoard ? close() : shownMoment && closeMoment())}
            showAreas={showAreas && view === "map"}
            highlightArea={area}
            highlightLane={lane}
            route={view === "lanes" || area ? null : route}
            faintRoute={!opened && !walks}
            laneMarks={view === "lanes"}
            callouts={callouts}
            dimmed={new Set(drawn.filter(faint).map((marker) => marker.ref))}
            glow={view === "map" ? glow : null}
            quiet={kind === "ALL" && view === "map" && !area}
            anchor={place && { point: place, height: 4, ref: anchor }}
            onPlan={setPlan}
            tools={compact && lookSwitch}
          >
            {words && !compact && <div className="wiki-map-words">{words}</div>}
            {reminder && chosen && (
              <MapReminder
                moment={reminder}
                onOpen={() => {
                  close()
                  update({ at: null, t: String(reminder.seconds) })
                  setReminder(null)
                }}
                onClose={() => setReminder(null)}
              />
            )}
          </MapBoard>
        </div>
        {content.tempo.length > 0 && (
          <MapTimeline
            tempo={content.tempo}
            end={end}
            open={moment}
            onOpen={(next) => {
              if (view === "waves" && next) return matchClock.seek(next.seconds)
              if (onBoard) close()
              update({ at: null, t: next ? String(next.seconds) : null })
            }}
            matchClock={matchClock}
            everything={showsAll}
            onEverything={setEverything}
          />
        )}
        {waves}
      </div>
      <MapCard
        open={!!onBoard && (!!place || compact)}
        onClose={close}
        anchor={anchor}
        clear={onBoard?.kind === "object" && onBoard.object.category === "EPIC" ? 84 : 30}
        stage={stage}
        title={onBoard ? nameOf(onBoard) : ""}
        labelledBy={DETAILS_NAME}
        subject={at ?? ""}
      >
        {onBoard && (
          <MapDetails
            content={content}
            images={images}
            chosen={onBoard}
            onPick={(ref) => ref !== at && open(ref)}
            onClose={compact ? undefined : close}
          />
        )}
      </MapCard>
      {compact && (
        <MapCard
          open={!!words}
          onClose={closeMoment}
          anchor={anchor}
          stage={stage}
          title={text("Diễn biến trận", "The match")}
          labelledBy="wiki-map-moment-title"
          subject={String(shownMoment?.seconds)}
        >
          {words}
        </MapCard>
      )}
      <MapReader
        content={content}
        images={images}
        chosen={reading ? chosen : null}
        onPick={(ref) => ref !== at && openFromList(ref)}
        onClose={close}
        onShow={showOnBoard}
        ground={plan ? <img src={plan} alt="" /> : undefined}
      />
      <MapCodex
        content={content}
        images={images}
        onPick={openFromList}
        onHover={setGlow}
        chosen={chosen?.kind === "object" ? chosen.object.code : chosen?.kind === "lane" ? chosen.lane.code : null}
      />
    </div>
  )
}
