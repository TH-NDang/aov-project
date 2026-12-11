import { useEffect, useMemo, useState, type ReactNode } from "react"
import { Link, useSearchParams } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import {
  CATEGORIES,
  clock,
  markers,
  objectsIn,
  refOf,
  resolveRef,
  timelineEnd,
  type Category,
  type TempoMoment,
} from "@aov/ui/lib/battle-map"
import { GameFrame } from "../../../components/game-frame"
import { WikiBreadcrumb } from "../../../components/wiki-breadcrumb"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { PublicMap } from "../mode-api"
import { MapBoard } from "./map-board"
import { MapCodex } from "./map-codex"
import { goToPart, mapParts, MapContents, partId, partName, useReadPart } from "./map-contents"
import { MapDetails } from "./map-details"
import { AreasToggle, LaneChooser, MapReminder, PartTitle } from "./map-parts"
import { TempoMomentCard, TempoRail } from "./map-tempo"
import { readAutoShow, useMatchClock, writeAutoShow } from "./use-match-clock"
import "./map-screen.css"

const ALL = new Set<Category>(CATEGORIES)
const STRUCTURES = new Set<Category>(["STRUCTURE"])
/** How far down the window a part counts as read: under the header and the contents bar. */
const READING_LINE = 150

/** What the board shows: every place, the lanes, or where the chosen mark of the match happens. */
type BoardView = "map" | "lanes" | "tempo"

/**
 * The whole map on one page: a contents bar, the board, and the parts in order (the kinds of places, the lanes, the
 * match tempo). Wide screens keep the bar and the board in view beside the parts and let the board follow the part
 * being read; phones give the lanes and the tempo a board of their own.
 */
export function MapScreen({ code, map }: { code: string; map: PublicMap }) {
  const { href } = useWikiContext()
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const [params, setParams] = useSearchParams()
  const { content, images } = map
  const at = params.get("at")
  const [showAreas, setShowAreas] = useState(false)
  const [autoShow, setAutoShow] = useState(readAutoShow)
  const [reminder, setReminder] = useState<TempoMoment | null>(null)
  // The object the codex points at, lit on the board.
  const [glow, setGlow] = useState<string | null>(null)
  const end = timelineEnd(content.tempo)
  const parts = useMemo(() => mapParts(content), [content])
  const read = useReadPart(parts, READING_LINE)

  const update = (changes: Record<string, string | null>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries(changes)) {
          if (value == null) next.delete(key)
          else next.set(key, value)
        }
        return next
      },
      { replace: true },
    )

  // Links from before the page was one page name a tab: land on its part, then drop the word from the address.
  const oldTab = params.get("tab")
  useEffect(() => {
    if (!oldTab) return
    if (oldTab === "lanes" || oldTab === "tempo") goToPart(oldTab)
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete("tab")
        return next
      },
      { replace: true },
    )
  }, [oldTab, setParams])

  const matchClock = useMatchClock(content.tempo, end, (moment) => {
    if (!autoShow) return
    setReminder(moment)
    update({ t: String(moment.seconds) })
  })
  useEffect(() => {
    if (!reminder) return
    const timer = window.setTimeout(() => setReminder(null), 7000)
    return () => window.clearTimeout(timer)
  }, [reminder])

  const chosen = resolveRef(content, at)
  const pick = (ref: string) => update({ at: ref === at ? null : ref })
  const close = () => update({ at: null })
  const chosenMoment =
    content.tempo.find((moment) => String(moment.seconds) === params.get("t")) ?? content.tempo[0] ?? null
  const laneRef = resolveRef(content, params.get("lane"))
  const chosenLane =
    laneRef?.kind === "lane" ? laneRef.lane : chosen?.kind === "lane" ? chosen.lane : (content.lanes[0] ?? null)
  const details =
    chosen && chosen.kind !== "lane" ? (
      <MapDetails content={content} images={images} chosen={chosen} onPick={pick} named={wide} />
    ) : null

  useEffect(() => {
    if (!wide || !details) return
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  // Kept between renders, so the ticking match clock does not make the board place its names again.
  const everything = useMemo(() => markers(content, ALL), [content])
  const structures = useMemo(() => markers(content, STRUCTURES), [content])
  const calloutRefs = new Set(
    (chosenMoment?.callouts ?? []).flatMap((callout) =>
      callout.objectCode ? [callout.objectCode, refOf(callout.objectCode, callout.spotKey)] : [],
    ),
  )
  const inArea = chosen?.kind === "area" ? new Set(objectsIn(content, chosen.area).map((found) => found.code)) : null

  const boardFor = (view: BoardView, overlay?: ReactNode) => {
    const drawn = view === "lanes" ? structures : everything
    const faint = (marker: (typeof drawn)[number]) =>
      view === "lanes" ||
      (view === "tempo"
        ? !calloutRefs.has(marker.ref) && !calloutRefs.has(marker.object.code)
        : !!inArea && !inArea.has(marker.object.code))
    return (
      <MapBoard
        content={content}
        images={images}
        markers={drawn}
        selected={view === "lanes" ? (chosenLane?.code ?? null) : view === "tempo" ? null : at}
        onPick={(ref) => (resolveRef(content, ref)?.kind === "lane" ? update({ lane: ref }) : pick(ref))}
        showAreas={view === "map" && showAreas}
        highlightArea={view === "map" && chosen?.kind === "area" ? chosen.area : null}
        highlightLane={view === "lanes" ? chosenLane : null}
        laneMarks={view === "lanes"}
        callouts={view === "tempo" ? (chosenMoment?.callouts ?? []) : []}
        dimmed={new Set(drawn.filter(faint).map((marker) => marker.ref))}
        glow={view === "map" ? glow : null}
      >
        {overlay}
      </MapBoard>
    )
  }

  const reminderNote = reminder && (
    <MapReminder
      moment={reminder}
      onOpen={() => {
        update({ t: String(reminder.seconds) })
        goToPart("tempo")
        setReminder(null)
      }}
      onClose={() => setReminder(null)}
    />
  )
  const areasToggle = content.areas.length > 0 && <AreasToggle on={showAreas} onChange={setShowAreas} />

  const lanesPart = content.lanes.length > 0 && (
    <section id={partId("lanes")} className="wiki-map-part" aria-labelledby={`${partId("lanes")}-title`}>
      <PartTitle id={`${partId("lanes")}-title`}>{text(...partName("lanes"))}</PartTitle>
      {!wide && <div className="wiki-map-compact-board">{boardFor("lanes")}</div>}
      <LaneChooser
        lanes={content.lanes}
        chosen={chosenLane?.code ?? null}
        onPick={(laneCode) => update({ lane: laneCode })}
      />
      {chosenLane && (
        <MapDetails content={content} images={images} chosen={{ kind: "lane", lane: chosenLane }} onPick={pick} />
      )}
    </section>
  )

  const tempoPart = content.tempo.length > 0 && (
    <section id={partId("tempo")} className="wiki-map-part" aria-labelledby={`${partId("tempo")}-title`}>
      <PartTitle id={`${partId("tempo")}-title`}>{text(...partName("tempo"))}</PartTitle>
      {!wide && <div className="wiki-map-compact-board">{boardFor("tempo", reminderNote)}</div>}
      <TempoRail
        tempo={content.tempo}
        end={end}
        chosen={chosenMoment}
        onChoose={(moment) => update({ t: String(moment.seconds) })}
        matchClock={matchClock}
        autoShow={autoShow}
        onAutoShow={(on) => {
          setAutoShow(on)
          writeAutoShow(on)
        }}
      />
      {chosenMoment && <TempoMomentCard moment={chosenMoment} />}
    </section>
  )

  const heading = (
    <header className="wiki-map-heading">
      <h1>{content.name || text("Bản đồ", "Map")}</h1>
      <p>
        <Link to={href(`/modes/${encodeURIComponent(code)}`)}>{map.modeName}</Link>
        {matchClock.running && read !== "tempo" && (
          <button type="button" className="wiki-map-heading-clock" onClick={() => goToPart("tempo")}>
            {clock(matchClock.seconds)}
          </button>
        )}
      </p>
    </header>
  )
  const codex = <MapCodex content={content} images={images} onPick={pick} onHover={setGlow} />

  if (wide) {
    const view: BoardView = read === "lanes" ? "lanes" : read === "tempo" ? "tempo" : "map"
    return (
      <div className="wiki-map-page" data-layout="wide">
        <WikiBreadcrumb
          className="wiki-map-breadcrumb"
          steps={[
            { label: text("Trang chủ", "Home"), to: href("/") },
            { label: text("Chế độ chơi", "Game modes"), to: href("/modes") },
            { label: map.modeName, to: href(`/modes/${encodeURIComponent(code)}`) },
            { label: text("Bản đồ", "Map") },
          ]}
        />
        {heading}
        <MapContents parts={parts} read={read} end={view === "map" && areasToggle} />
        <div className="wiki-map-stage">
          <div className="wiki-map-stage-board">{boardFor(view, reminderNote)}</div>
          <div className="wiki-map-parts">
            {details && (
              <div className="wiki-map-sheet-anchor">
                <div className="wiki-map-sheet">
                  <GameFrame as="section" aria-label={text("Chi tiết", "Details")}>
                    <div className="wiki-map-sheet-body">{details}</div>
                  </GameFrame>
                  <button
                    type="button"
                    className="wiki-map-sheet-close"
                    aria-label={text("Đóng", "Close")}
                    title={text("Đóng", "Close")}
                    onClick={close}
                  >
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="m6 6 12 12M18 6 6 18" />
                    </svg>
                  </button>
                </div>
              </div>
            )}
            {codex}
            {lanesPart}
            {tempoPart}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="wiki-map-page" data-layout="compact">
      {heading}
      <div className="wiki-map-compact-board">{boardFor("map")}</div>
      {areasToggle}
      <MapContents parts={parts} read={read} />
      <div className="wiki-map-parts">
        {codex}
        {lanesPart}
        {tempoPart}
      </div>
      <PublicDrawer open={!!details} onOpenChange={(open) => !open && close()}>
        <PublicDrawerContent aria-describedby={undefined} title={chosenTitle(chosen)}>
          {details}
        </PublicDrawerContent>
      </PublicDrawer>
    </div>
  )
}

function chosenTitle(chosen: ReturnType<typeof resolveRef>) {
  if (!chosen) return undefined
  return chosen.kind === "object" ? chosen.object.name : chosen.kind === "area" ? chosen.area.name : chosen.lane.name
}
