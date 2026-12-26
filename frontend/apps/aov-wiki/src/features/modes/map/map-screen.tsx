import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router"
import {
  centre,
  isRandom,
  momentAt,
  objectsIn,
  resolveRef,
  timelineEnd,
  type MapPoint,
  type Resolved,
  type Side,
  type Standing,
  type TempoMoment,
} from "@aov/ui/lib/battle-map"
import { drawFrom, outcomes } from "@aov/ui/lib/map-draw"
import { groundsOf } from "@aov/ui/lib/map-grounds"
import { wayOf } from "@aov/ui/lib/map-patrol"
import type { Role } from "@aov/ui/lib/map-roles"
import type { Viewer } from "@aov/ui/lib/map-sight"
import { buildingOf, contested, departures } from "@aov/ui/lib/map-waves"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { WikiShareButton } from "../../../components/wiki-share-button"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { PublicMap } from "../mode-api"
import { useMediaQuery } from "../../../lib/use-media-query"
import { MapBoard, type MapBoardHandle, type Met } from "./map-board"
import { DOCK, MapCard } from "./map-card"
import { MapDetails } from "./map-details"
import { DETAILS_NAME } from "./map-details-parts"
import { AREAS, AT_FIRST_OFF, LANES, lanesOf, layerGroups, nameOf, REACH, SOLDIERS } from "./map-layer-model"
import { LAYERS_ID, LayersButton, MapLayers } from "./map-layers"
import { HELP_ID, HELP_NAME, HelpButton, MapHelp } from "./map-help"
import { WalkingNote } from "./map-hints"
import { MapReminder } from "./map-parts"
import { RoleChoice, RoleSide } from "./map-roles"
import { MapMoment, MomentSaid } from "./map-moment"
import { panelTitle } from "./map-panel"
import { BattleSaid, KillButton, KillNote, SoldierLine } from "./map-soldiers"
import { MapTeams, useHeroesByCode } from "./map-teams"
import { MapTimeline } from "./map-timeline"
import { MapTower } from "./map-tower"
import { MapViews } from "./map-views"
import { looksOf, type MapLook } from "./relief/load-relief"
import type { ReliefView } from "./relief/relief-view"
import { createLives } from "./tower-lives"
import { playedBy, SAMPLE, useBattle, useLanes } from "./use-battle"
import { MOST, teamOf } from "./map-formation"
import { useDismiss } from "./use-dismiss"
import { useFights } from "./use-fights"
import { useFormation } from "./use-formation"
import { useMarchOf } from "./use-march"
import { useMatchClock } from "./use-match-clock"
import { usePatrolTime } from "./use-patrol"
import { useRoles } from "./use-roles"
import { useScene, type SceneView } from "./use-scene"
import "./map-screen.css"

/** The names of the looks the board can take. */
const LOOK_NAMES: Record<MapLook, readonly [string, string]> = {
  photo: ["Ảnh trong game", "In-game picture"],
  model: ["Mô hình 3D", "3D model"],
  flat: ["Bản vẽ", "Drawing"],
}

/** What the card of a role takes beside its place, in pixels: the gap, its point, itself and the edge of the board. */
const CARD_ROOM = 30 + 8 + 320 + 14
/** What a docked card leaves free before the first place it speaks of: the body of a big monster there. */
const BODY_ROOM = 28

/** What answers a press by itself while a mark is lit; one anywhere else puts it out. */
const KEEPS_MARK = ".wiki-map-stage-board, .wiki-map-timeline, .wiki-map-looks"

/** What is drawn over the ground, which would take the place of the light and the dark. */
const DRAWN_OVER = [LANES, AREAS, REACH]

/** No tower shows its reach. */
const NONE: never[] = []

/** Where the board looks for a chosen area or thing, and the marker there when it is a monster out of its pit. */
function placeOf(
  chosen: Exclude<Resolved, { kind: "lane" }>,
  standings: readonly Standing[],
): { point: MapPoint | null; ref?: string } {
  if (chosen.kind === "area") return { point: centre(chosen.area.outline) }
  if (chosen.patrol) return { point: chosen.patrol.path[0] ?? null }
  if (chosen.spot) return { point: chosen.spot }
  const own = standings.filter(({ object }) => object === chosen.head)
  const stands = own.find(({ patrol }) => !patrol) ?? own[0]
  return { point: stands?.spot ?? chosen.head.positions[0] ?? null, ref: stands?.ref }
}

/**
 * The whole map on one page: the board with the list of what it shows at its side, and the match as a line under both.
 * Everything the map knows opens from its own place on the board, over it, so the page stays where the reader is.
 */
export function MapScreen({ code, map }: { code: string; map: PublicMap }) {
  const { href } = useWikiContext()
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  const [params, setParams] = useSearchParams()
  const { content, images } = map
  const groups = useMemo(() => layerGroups(content), [content])
  const grounds = useMemo(() => groundsOf(content), [content])
  const [hidden, setHidden] = useState<ReadonlySet<string>>(
    () => new Set([...AT_FIRST_OFF, ...(params.has("sight") ? DRAWN_OVER : [])]),
  )
  // Beside the board the list is open from the start; where it would lie over the board it waits to be asked for.
  const beside = useMediaQuery("(min-width: 1200px)")
  const [layersOpen, setLayersOpen] = useState<boolean | null>(null)
  /** What the fog has taken off the ground, to bring that back and nothing else. */
  const quieted = useRef<readonly string[]>(
    params.has("sight") ? DRAWN_OVER.filter((key) => !AT_FIRST_OFF.includes(key)) : [],
  )
  /** Whether the places of the heroes are open; a link that has some opens with them. */
  const [placing, setPlacing] = useState(() => ["blue", "red", "note"].some((key) => params.has(key)))
  const [help, setHelp] = useState(false)
  /** Whether all that is said of the mark by now is open. */
  const [more, setMore] = useState(false)
  const layers = layersOpen ?? beside
  const soldiers = !hidden.has(SOLDIERS)
  // Until the reader says otherwise, everything shows while no time of the match is, and only what has come after that.
  const [everything, setEverything] = useState<boolean | null>(null)
  const ground = useLanes(content)
  const [reminder, setReminder] = useState<TempoMoment | null>(null)
  // What a list points at, lit on the board.
  const [glow, setGlow] = useState<string | null>(null)
  // The soldier or the bush whose kind is open: the map has no place of its own for one of them.
  const [met, setMet] = useState<Met | null>(null)
  const [lives] = useState(createLives)
  const looks = useMemo(() => looksOf(content), [content])
  const [look, setLook] = useState<MapLook>(looks[0]!)
  const end = timelineEnd(content.tempo)

  // What the game picks at random: drawn once for the match the reader looks at, and anew whenever they come to its time.
  const picks = useMemo(() => outcomes(content), [content])
  const [draw, setDraw] = useState(() => drawFrom(picks, null))
  const drawAgain = () => setDraw((last) => drawFrom(picks, last))
  const isDrawn = ({ seconds }: TempoMoment) => seconds === draw?.head.firstSpawn?.seconds

  const at = params.get("at")
  const chosen = resolveRef(content, at)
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

  // Once the reader has changed the lanes they watch those, so the marks of the match only pass by under the board.
  const playing = soldiers && ground.touched
  const matchClock = useMatchClock(content.tempo, end, (reached) => {
    if (isDrawn(reached)) drawAgain()
    if ((playing || placing) && !chosen) return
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
  const helpButton = useRef<HTMLButtonElement>(null)
  const [stage, setStage] = useState<HTMLElement | null>(null)
  const opener = useRef<HTMLElement | null>(null)
  // How the reader looked at the map before a place brought it closer.
  const before = useRef<ReliefView | null>(null)

  /** A drawer covers the lower half of a phone, so the board moves up under the header. */
  const raiseBoard = () => compact && stage?.scrollIntoView({ block: "start", behavior: "smooth" })
  const open = (ref: string, thing: typeof met = null) => {
    if (!chosen) opener.current = document.activeElement as HTMLElement | null
    setMet(thing)
    setHelp(false)
    if (!beside) setLayersOpen(false)
    update({ at: ref })
    raiseBoard()
  }
  /** Lights the way to a place of a role; the one that is lit already closes. */
  const openRole = (next: Role, spot: number) => {
    if (next === role.open && spot === role.picked) return close()
    role.pick(next, spot)
    if (next.lane !== lane) open(next.lane.code)
  }
  const openLayers = (next: boolean) => {
    setLayersOpen(next)
    if (!next || !compact) return
    setHelp(false)
    if (chosen || moment) update({ at: null, t: null })
    raiseBoard()
  }
  /** Shows the light of a side, with the roles and the areas off the ground for as long as it lasts, or lifts the fog. */
  const setFog = (next: Viewer | null) => {
    if (!next !== !fog) {
      const off = next ? DRAWN_OVER.filter((key) => !hidden.has(key)) : quieted.current
      quieted.current = next ? off : []
      setHidden(new Set(next ? [...hidden, ...off] : [...hidden].filter((key) => !off.includes(key))))
    }
    team.setFog(next)
  }
  /** Looks at the map again as before a place brought it closer. */
  const goBack = () => {
    if (before.current) board.current?.back(before.current)
    before.current = null
  }
  /** Opens the places of the heroes over the foot of the board, where nothing else can be read meanwhile, or closes them. */
  const openPlaces = (next: boolean) => {
    setPlacing(next)
    if (!next) return
    if (chosen || moment) update({ at: null, t: null })
    goBack()
    setMore(false)
    setHelp(false)
    if (!beside) setLayersOpen(false)
    raiseBoard()
  }
  const openHelp = (next: boolean) => {
    setHelp(next)
    if (!next) return
    if (chosen) close()
    if (!beside) setLayersOpen(false)
    raiseBoard()
  }
  const close = () => {
    update({ at: null })
    goBack()
    if (opener.current?.isConnected) opener.current.focus({ preventScroll: true })
  }
  /** Puts out the mark that is lit, with all that is said of it. */
  const closeMoment = () => {
    setMore(false)
    update({ t: null })
  }

  /** A place lights itself, a lane its road and an open mark the places it speaks of. */
  const lane = chosen?.kind === "lane" ? chosen.lane : null
  const role = useRoles(content, lane)
  const view: SceneView = lane ? "lanes" : !chosen && moment ? "tempo" : "map"
  const area = chosen?.kind === "area" ? chosen.area : null
  const opened = chosen?.kind === "object" ? chosen : null
  const shownMoment = view === "tempo" ? moment : null

  // The time the board shows: that of the open mark, else of the match clock once it has run. A running clock carries on
  // from the mark it has opened by itself.
  const { running, seconds } = matchClock
  const past = running || seconds > (moment?.seconds ?? 0)
  const carried = past && !!moment && momentAt(content.tempo, seconds) === moment
  const time = moment && !carried ? moment.seconds : seconds > 0 || running ? seconds : null
  const showsAll = everything ?? time == null
  const towers = useBattle(ground, time ?? 0)
  const team = useFormation(content, params, towers.fallen, update)
  const { fog, statues } = team.formation
  const heroes = useHeroesByCode(statues.length > 0)
  const live = running && (!moment || carried)
  const battle = playedBy(towers, matchClock, { time, live }, () => {
    if (!soldiers) setHidden(new Set([...hidden].filter((key) => key !== SOLDIERS)))
  })
  // The lanes whose fights are noted: every one, or the one that is open.
  const watched = lane?.code ?? (view === "map" && !chosen ? null : "")
  const meets = useMemo(
    () => (playing ? towers.lanes.filter((each) => watched == null || each.lane.code === watched) : []),
    [playing, watched, towers.lanes],
  )
  const fights = useFights(content, towers, time ?? SAMPLE, playing)
  const noted = useMemo(() => fights.filter((fight) => meets.includes(fight.lane)), [fights, meets])
  const { standings, callouts, absent, ruins, drawn, counts, guns } = useScene({
    content,
    battle: towers,
    view,
    time,
    everything: showsAll,
    hidden,
    moment: shownMoment,
    draw,
    chosen: opened && !opened.patrol ? opened.object : null,
    patrols: !!opened?.patrol,
    fights: noted,
  })
  const stands = chosen && chosen.kind !== "lane" ? placeOf(chosen, standings) : null
  const soldier = opened?.object.category === "MINION" ? (met?.place ?? null) : null
  const monster = opened?.object.category === "EPIC"
  // One that walks the map or may come to either of several pits is read from all of it, not from one place.
  const roams = !!opened && monster && (!!opened.patrol || isRandom(content, opened.head))
  const pits = roams && !opened.patrol ? opened.head.positions : []
  const first = pits.reduce<MapPoint | null>((left, spot) => (left && left.x < spot.x ? left : spot), null)
  const bush = opened?.object.glyph === "BUSH" ? (met?.place ?? null) : null
  const place = lane ? role.place : (soldier ?? bush ?? first ?? stands?.point)
  // A later form has no place of its own: the board points at its family's.
  const marked =
    opened && !opened.patrol && (roams || !opened.spot)
      ? (!roams && stands?.ref) || opened.head.code
      : chosen
        ? at
        : null
  const selected = soldier ? null : marked
  const placeX = place?.x
  const placeY = place?.y
  const isRole = !!lane
  // Once red soldiers are killed the blue ones walk on to the right, so the card keeps off that way.
  const ahead = soldier && met?.soldier?.side === "RED"
  // A red role comes from the upper right, so its card stands in the other corner instead of over the way.
  const isRed = role.open?.side === "RED"
  const { beside: cardAt, isChoice } = role
  useEffect(() => {
    if (placeX == null || placeY == null) return
    if (roams) {
      before.current ??= board.current?.view() ?? null
      const covered = compact ? 0 : (stage?.getBoundingClientRect().left ?? 0) + DOCK + BODY_ROOM
      return board.current?.whole({ x: placeX, y: placeY }, covered)
    }
    // A role is read from its base to its place, so the map stays as it is unless that place is out of sight.
    if (isRole && board.current?.sees({ x: placeX, y: placeY })) {
      if (compact || isRed || !isChoice || !cardAt) return
      before.current ??= board.current.view()
      return board.current.makeRoom(cardAt, CARD_ROOM)
    }
    before.current ??= board.current?.view() ?? null
    // Off the middle on a wide screen, away from the side the card opens to; high on a phone, above the drawer.
    const spot = compact ? { x: 0.5, y: 0.42 } : { x: ahead ? 0.64 : placeX > 70 ? 0.6 : 0.4, y: 0.52 }
    board.current?.show({ x: placeX, y: placeY }, spot, isRole ? 1 : compact ? 1.9 : 1.6)
  }, [placeX, placeY, isRole, roams, isChoice, isRed, cardAt, ahead, compact, stage])

  const clock = live ? matchClock : null
  /** Whether soldiers walk by the clock on a board the reader has nothing else open on, and has not touched yet. */
  const walking =
    live && soldiers && !playing && !chosen && !placing && !help && !!departures(content, seconds, 1).length
  const march = useMarchOf(content, towers, time, showsAll, clock, soldiers)

  // A monster shows its way while it walks on the board, brightly when it is there by the time shown or open.
  const walker = standings.find((standing) => standing.patrol)
  const patrol = opened?.patrol ?? walker?.patrol ?? null
  const walks = time != null && walker?.certain

  const route = useMemo(() => patrol && wayOf(patrol), [patrol])
  // The mark whose sentence stands under the board: the one that is lit, else the last that has come.
  const told = moment ?? (time ? momentAt(content.tempo, time) : null)
  const said = more && !chosen && !playing ? told : null
  // What is said of it, or the places of the heroes, lie over the foot of a wide board, so the whole map steps up to
  // stand clear above them.
  const covers = !compact && (!!said || placing)
  const words = useRef<HTMLElement>(null)
  useEffect(() => {
    const [shown, was] = [board.current, board.current?.view()]
    if (!covers || !was) return
    return () => shown!.settle(was)
  }, [covers])
  useEffect(() => {
    if (covers) board.current?.above(words.current?.offsetHeight ?? 0)
  }, [covers, said, placing])
  useDismiss(!compact && (!!said || !!shownMoment), KEEPS_MARK, closeMoment)
  // A press anywhere else goes on with the page and leaves the heroes to it.
  useDismiss(placing, "body", () => setPlacing(false))
  const patrolTime = usePatrolTime(walks ? patrol : null, moment ? null : time, clock)

  const shownSeconds = moment && !carried ? moment.seconds : seconds

  const calledOut = new Set(callouts.map((callout) => callout.ref))
  const inArea = area && new Set(objectsIn(content, area).map((found) => found.code))
  const faint = ({ ref, object }: (typeof drawn)[number]) => {
    if (view === "lanes") return true
    if (view === "tempo") return !calledOut.has(ref)
    return !!inArea && !inArea.has(object.code)
  }

  const building = useMemo(() => (chosen && at ? buildingOf(towers.lanes, at) : null), [chosen, at, towers.lanes])
  const fell = !!building && (towers.fallen.has(building.ref) || building.side === towers.lost?.base)
  const gun = fell ? null : building
  /** The soldier the card is about, unless only its kind is. */
  const pressed = soldier ? met?.soldier : undefined
  const walked = pressed && towers.lanes.find((each) => each.lane.code === pressed.lane)
  const its = pressed && walked && { soldier: pressed, lane: walked, battle }
  const shownGrounds = useMemo(
    () => grounds.filter(({ kind }) => !hidden.has(kind === "lane" ? LANES : AREAS)),
    [grounds, hidden],
  )
  /** Those of the sides that are on, and of the side whose role is open. */
  const shownRoles = useMemo(() => {
    const isOn = (side: Side) => !hidden.has(LANES) && !hidden.has(lanesOf(side))
    return role.roles.filter(({ side }) => isOn(side) || side === role.open?.side)
  }, [role.roles, role.open, hidden])
  const stretches = useMemo(() => meets.map((each) => contested(each, towers.fallen)), [meets, towers.fallen])
  /** Lights a mark of the match on the map, or puts it out. */
  const openMark = (next: TempoMoment | null) => {
    if (playing && !chosen && next) return matchClock.seek(next.seconds)
    // A running clock follows the reader's own match, so reading another mark leaves it alone.
    if (next && !running) matchClock.seek(next.seconds)
    if (chosen) close()
    if (next && next !== moment && isDrawn(next)) drawAgain()
    setHelp(false)
    setPlacing(false)
    if (!next) setMore(false)
    if (compact) setLayersOpen(false)
    update({ at: null, t: next ? String(next.seconds) : null })
  }
  /** What lies over the foot of the board, or on a phone right under it. */
  const places = placing && (
    <MapTeams
      ref={words}
      formation={team.formation}
      heroes={heroes}
      team={team.team}
      onTeam={team.setTeam}
      onPlant={team.plant}
      onHero={team.name}
      onRemove={(index) => team.move(index, null)}
      onNote={team.note}
    />
  )
  const wordsOfMark = said && (
    <MapMoment
      ref={words}
      content={content}
      images={images}
      moment={said}
      draw={draw && said.seconds >= (draw.head.firstSpawn?.seconds ?? 0) ? draw : null}
      onDraw={drawAgain}
      onPick={open}
    />
  )
  const list = (
    <MapLayers
      groups={groups}
      hidden={hidden}
      onHidden={setHidden}
      counts={counts}
      images={images}
      onHover={setGlow}
      timed={!showsAll}
      onTimed={(timed) => {
        setEverything(!timed)
        // Before the match has run hardly anything has come yet, and an empty map would look broken.
        if (timed && time == null) matchClock.seek(SAMPLE)
      }}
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
      <div className="wiki-map-stage" ref={setStage}>
        {!compact && layers && (
          <aside className="wiki-map-layers-side" id={LAYERS_ID} aria-label={text("Bộ lọc", "Filter")}>
            {list}
          </aside>
        )}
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
            ruins={ruins}
            march={march}
            selected={lane ? lane.code : selected}
            onPick={(ref) => (ref === at || ref === selected ? close() : open(ref))}
            onThing={open}
            onSiege={lives.tell}
            onPlant={
              placing && teamOf(team.formation, team.team).length < MOST
                ? (place) => team.plant(team.team, place)
                : undefined
            }
            onGround={() => {
              if (chosen) close()
              else if (help) setHelp(false)
              else if (shownMoment || said) closeMoment()
            }}
            highlightArea={area}
            highlightLane={lane}
            ways={role.ways}
            route={view === "lanes" || area || (fog && !opened) ? null : route}
            faintRoute={!opened?.patrol && !walker?.certain}
            patrolTime={patrolTime}
            roles={shownRoles}
            openRole={role.open}
            picked={role.picked}
            onRole={openRole}
            faintRoles={view === "tempo" || !!area}
            grounds={shownGrounds}
            chosenGround={area && (grounds.find(({ ref }) => ref === area.code) ?? null)}
            stretches={stretches}
            guns={hidden.has(REACH) ? NONE : guns}
            opened={gun}
            callouts={callouts}
            dimmed={new Set(drawn.filter(faint).map((marker) => marker.ref))}
            glow={view === "map" ? glow : null}
            watch={team.watch}
            fog={fog}
            heroes={heroes}
            free={team.free}
            onStatue={team.move}
            onHero={team.name}
            anchor={place && { point: cardAt ?? place, height: 4, ref: anchor }}
            tools={
              <>
                {compact && lookSwitch}
                <MapViews fog={fog} onFog={setFog} teams={placing} onTeams={openPlaces}>
                  <HelpButton ref={helpButton} open={help} onOpen={openHelp} />
                </MapViews>
              </>
            }
          >
            {walking && <WalkingNote />}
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
          <LayersButton open={layers} onOpen={openLayers} />
          {!compact && (places || wordsOfMark)}
        </div>
        {compact && places}
        <MapTimeline
          content={content}
          images={images}
          end={end}
          matchClock={matchClock}
          seconds={shownSeconds}
          open={moment}
          now={told}
          onOpen={openMark}
          onSeek={(at) => {
            matchClock.seek(at)
            if (moment) update({ t: null })
          }}
        >
          {playing ? (
            <BattleSaid content={content} images={images} battle={battle} seconds={march.seconds ?? seconds} />
          ) : (
            <MomentSaid
              moment={told}
              more={!!said}
              onMore={(next) => {
                setPlacing(false)
                setMore(next)
              }}
            />
          )}
        </MapTimeline>
        {compact && wordsOfMark}
      </div>
      <MapCard
        open={!!chosen && (!!place || compact)}
        onClose={close}
        anchor={anchor}
        clear={monster ? 84 : its ? 64 : 30}
        side={ahead ? "left" : "right"}
        narrow={isRole}
        docked={roams || isRed}
        titled
        stage={stage}
        title={chosen ? text(...nameOf(chosen)) : ""}
        labelledBy={DETAILS_NAME}
        subject={at ?? ""}
      >
        {chosen && (
          <MapDetails
            content={content}
            images={images}
            chosen={chosen}
            onPick={(ref) => ref !== at && open(ref, met)}
            onClose={compact ? undefined : close}
            action={
              lane && role.open && role.open.spots.length > 1 ? (
                <RoleChoice role={role.open} picked={role.picked} onPick={(spot) => role.pick(role.open!, spot)} />
              ) : building ? (
                <MapTower
                  tower={building}
                  lives={lives}
                  lanes={towers.lanes}
                  down={towers.fallen}
                  fallen={fell}
                  onPress={building.object.glyph === "TOWER" ? () => battle.press(building.ref) : undefined}
                />
              ) : (
                its && <KillNote side={its.soldier.side} />
              )
            }
            line={its ? <SoldierLine {...its} /> : role.open && <RoleSide role={role.open} />}
            beside={its && <KillButton {...its} />}
          />
        )}
      </MapCard>
      {compact && (
        <MapCard
          open={layers}
          onClose={() => setLayersOpen(false)}
          anchor={anchor}
          stage={stage}
          title={text("Bộ lọc", "Filter")}
          subject="layers"
        >
          {list}
        </MapCard>
      )}
      <MapCard
        open={help}
        onClose={() => setHelp(false)}
        anchor={helpButton}
        clear={10}
        narrow
        titled
        stage={stage}
        title={text(...HELP_NAME)}
        labelledBy={panelTitle(HELP_ID)}
        subject="help"
      >
        <MapHelp onClose={compact ? undefined : () => setHelp(false)} />
      </MapCard>
    </div>
  )
}
