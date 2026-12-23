import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router"
import {
  CATEGORIES,
  CATEGORY_NAMES,
  markers,
  objectsIn,
  placeCallouts,
  resolveRef,
  timelineEnd,
  type Category,
  type TempoMoment,
} from "@aov/ui/lib/battle-map"
import { WikiShareButton } from "../../../components/wiki-share-button"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { PublicMap } from "../mode-api"
import { MapBoard } from "./map-board"
import { MapCodex } from "./map-codex"
import { MapDetails } from "./map-details"
import { MapFilter } from "./map-filter"
import { MapMatch } from "./map-match"
import { MapReminder } from "./map-parts"
import { useMatchClock } from "./use-match-clock"
import "./map-screen.css"

const ALL = new Set<Category>(CATEGORIES)
const STRUCTURES = new Set<Category>(["STRUCTURE"])

/**
 * The whole map on one page with one scroll: what the board shows, the board, and beside it (under it on phones) the
 * match by its marks or, in the same place, everything about the chosen place; then every kind of place over the whole
 * width. Nothing lies over the page and nothing scrolls inside it.
 */
export function MapScreen({ code, map }: { code: string; map: PublicMap }) {
  const { href } = useWikiContext()
  const text = useWikiText()
  const [params, setParams] = useSearchParams()
  const { content, images } = map
  const [showAreas, setShowAreas] = useState(false)
  const [kind, setKind] = useState<Category | null>(null)
  const [reminder, setReminder] = useState<TempoMoment | null>(null)
  // The object the codex points at, lit on the board.
  const [glow, setGlow] = useState<string | null>(null)
  const end = timelineEnd(content.tempo)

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
        { replace: true },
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
    update({ t: String(reached.seconds) })
    // The mark opens in its row by itself; while a place stands there instead, a note on the board says so.
    setReminder(chosen ? reached : null)
  })
  useEffect(() => {
    if (!reminder) return
    const timer = window.setTimeout(() => setReminder(null), 7000)
    return () => window.clearTimeout(timer)
  }, [reminder])

  const stage = useRef<HTMLDivElement>(null)
  const side = useRef<HTMLDivElement>(null)
  const opener = useRef<Element | null>(null)
  // How far down the page the reader was in the list when they opened a place from it; null when opened at the board.
  const [readFrom, setReadFrom] = useState<number | null>(null)
  const open = (ref: string) => {
    if (!chosen) opener.current = document.activeElement
    update({ at: ref })
    // The place opens beside the board, which may have scrolled away above.
    const top = stage.current
    if (top && top.getBoundingClientRect().top < parseFloat(getComputedStyle(top).scrollMarginTop))
      top.scrollIntoView({ block: "start" })
  }
  const openFromList = (ref: string) => {
    setReadFrom(window.scrollY)
    open(ref)
  }
  const returnTo = useRef<number | null>(null)
  const close = () => {
    returnTo.current = readFrom
    setReadFrom(null)
    update({ at: null })
  }
  const isOpen = !!chosen
  const wasOpen = useRef(isOpen)
  useLayoutEffect(() => {
    if (wasOpen.current && !isOpen) {
      if (returnTo.current != null) window.scrollTo(0, returnTo.current)
      returnTo.current = null
      const back = opener.current?.isConnected ? (opener.current as HTMLElement) : side.current
      back?.focus({ preventScroll: true })
    }
    wasOpen.current = isOpen
  }, [isOpen])
  useEffect(() => {
    if (!isOpen) return
    const onKey = (event: KeyboardEvent) => {
      // In the site's search the key belongs to the search.
      const typing = event.target instanceof HTMLInputElement
      if (event.key === "Escape" && !event.defaultPrevented && !typing) close()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  /** A place lights itself, a lane its road and an open mark the places it speaks of; otherwise the kinds decide. */
  const view = chosen?.kind === "lane" ? "lanes" : !chosen && moment ? "tempo" : "map"
  const lane = chosen?.kind === "lane" ? chosen.lane : null
  const area = chosen?.kind === "area" ? chosen.area : null
  // A later form has no place of its own: the board points at its family's.
  const selected = chosen?.kind === "object" && !chosen.spot ? chosen.head.code : at
  const shownMoment = view === "tempo" ? moment : null

  // Kept between renders, so the ticking match clock does not make the board place its names again.
  const callouts = useMemo(() => placeCallouts(content, shownMoment?.callouts ?? []), [content, shownMoment])
  const everything = useMemo(() => markers(content, ALL), [content])
  const structures = useMemo(() => markers(content, STRUCTURES), [content])
  const drawn = view === "lanes" ? structures : everything
  const calledOut = new Set(callouts.map((callout) => callout.ref))
  const inArea = area && new Set(objectsIn(content, area).map((found) => found.code))
  const faint = ({ ref, object }: (typeof drawn)[number]) => {
    if (view === "lanes") return true
    if (view === "tempo") return !calledOut.has(ref)
    if (inArea) return !inArea.has(object.code)
    return !!kind && object.category !== kind && selected !== ref && selected !== object.code
  }

  /** Brings the board back to its places, when a lane, an area or a mark has lit it another way. */
  const showPlaces = () => {
    if (view !== "map" || area) update({ at: null, t: null })
  }

  return (
    <div className="wiki-map-page">
      <header className="wiki-map-heading">
        <h1>{content.name || text("Bản đồ", "Map")}</h1>
        <Link to={href(`/modes/${encodeURIComponent(code)}`)}>{map.modeName}</Link>
        <WikiShareButton worded />
      </header>
      <MapFilter
        content={content}
        shown={view === "map" && !area ? kind : undefined}
        onShow={(next) => {
          setKind(next)
          showPlaces()
        }}
        areas={showAreas && view === "map"}
        onAreas={(on) => {
          setShowAreas(on)
          if (view !== "map") showPlaces()
        }}
      />
      <div className="wiki-map-stage" ref={stage}>
        <div className="wiki-map-stage-board">
          <MapBoard
            content={content}
            images={images}
            markers={drawn}
            selected={view === "tempo" ? null : view === "lanes" ? (lane?.code ?? null) : selected}
            onPick={(ref) => (ref === at || ref === selected ? close() : open(ref))}
            showAreas={view === "map" && showAreas}
            highlightArea={area}
            highlightLane={lane}
            laneMarks={view === "lanes"}
            callouts={callouts}
            dimmed={new Set(drawn.filter(faint).map((marker) => marker.ref))}
            glow={view === "map" ? glow : null}
          >
            {reminder && chosen && (
              <MapReminder
                moment={reminder}
                onOpen={() => {
                  setReadFrom(null)
                  update({ at: null, t: String(reminder.seconds) })
                  setReminder(null)
                }}
                onClose={() => setReminder(null)}
              />
            )}
          </MapBoard>
        </div>
        <div className="wiki-map-side" ref={side} tabIndex={-1}>
          {chosen ? (
            <MapDetails
              content={content}
              images={images}
              chosen={chosen}
              onPick={(ref) => ref !== at && open(ref)}
              onClose={close}
              wayBack={
                readFrom != null && chosen.kind === "object"
                  ? text(...CATEGORY_NAMES[chosen.object.category])
                  : text("Diễn biến trận", "The match")
              }
            />
          ) : (
            <MapMatch
              tempo={content.tempo}
              lanes={content.lanes}
              end={end}
              open={moment}
              onOpen={(next) => update({ t: next ? String(next.seconds) : null })}
              matchClock={matchClock}
              onLane={open}
            />
          )}
        </div>
      </div>
      <MapCodex
        content={content}
        images={images}
        onPick={openFromList}
        onHover={setGlow}
        chosen={chosen?.kind === "object" ? chosen.object.code : null}
      />
    </div>
  )
}
