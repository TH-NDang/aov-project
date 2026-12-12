import { useEffect, useRef, useState, type AnimationEvent, type CSSProperties } from "react"
import { useQuery } from "@tanstack/react-query"
import { heroArtStatesQuery, type HeroArtLook, type HeroArtLookIndex } from "../lib/hero-api"
import { artLookKey, indexArtLooks, nextArtState, type ArtStateWay } from "../lib/art-states"
import { WikiImage } from "./wiki-image"
import "./art-states.css"

const indexes = new WeakMap<HeroArtLookIndex, ReturnType<typeof indexArtLooks<HeroArtLook>>>()

/**
 * The look of a hero, or of one of its skins, that goes through states, once the list of such looks has arrived; with
 * how far into its first hold it starts. Undefined when the look has a single picture.
 */
export function useArtStates(heroId: string, skinKey?: string | null) {
  const { data } = useQuery(heroArtStatesQuery())
  if (!data) return undefined
  let index = indexes.get(data)
  if (!index) {
    index = indexArtLooks(data.items)
    indexes.set(data, index)
  }
  return index.get(artLookKey(heroId, skinKey))
}

/**
 * A list card's picture that goes through its states (ADR-056): each state holds while a tick in the top left corner
 * fills, then the next one is wiped in along the diagonal behind a gold edge, settling from a slight zoom while the old
 * one dims. The hold waits while the card is pointed at or focused, off screen, or in a hidden tab; with reduced motion
 * the states cross-fade. The pictures are decorative: the card names its subject.
 */
export function ArtStates({
  look,
  offset = 0,
  frameWidth,
  width,
  height,
  marksTop,
  onFail,
}: {
  look: HeroArtLook
  /** How far into its first hold the look starts, in milliseconds, so neighbouring cards turn apart. */
  offset?: number
  frameWidth: number
  width: string
  height: string
  /** How far down the ticks stand, in pixels, when the card wears something else in its top left corner. */
  marksTop?: number
  /** Called when a state's picture cannot load, so the card can show its usual picture instead. */
  onFail: () => void
}) {
  const root = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState(0)
  const [turn, setTurn] = useState<{ from: number; way: ArtStateWay } | null>(null)
  const [held, setHeld] = useState(false)
  const [offScreen, setOffScreen] = useState(false)
  const [hiddenTab, setHiddenTab] = useState(false)
  const { states } = look

  useEffect(() => {
    const element = root.current
    if (!element || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(([entry]) => setOffScreen(!entry.isIntersecting))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const follow = () => setHiddenTab(document.visibilityState === "hidden")
    follow()
    document.addEventListener("visibilitychange", follow)
    return () => document.removeEventListener("visibilitychange", follow)
  }, [])

  function holdEnded() {
    const next = nextArtState(shown, states.length)
    setHeld(true)
    setTurn({ from: shown, way: next.way })
    setShown(next.index)
  }

  function turnEnded(event: AnimationEvent<HTMLSpanElement>) {
    if (event.target === event.currentTarget) setTurn(null)
  }

  const label = states[turn ? turn.from : shown]?.label
  const skip: CSSProperties | undefined = held || !offset ? undefined : { animationDelay: `${-offset}ms` }

  return (
    <span
      ref={root}
      className="wiki-art-states"
      data-turn={turn?.way}
      data-idle={offScreen || hiddenTab || undefined}
      style={marksTop === undefined ? undefined : ({ "--wiki-art-states-marks-top": `${marksTop}px` } as CSSProperties)}
      onAnimationEnd={turnEnded}
    >
      {states.map((state, index) => {
        const url = state.image.currentVersion?.url
        if (!url) return null
        const role =
          index === shown
            ? turn
              ? "wiki-art-states-entering"
              : "wiki-art-states-shown"
            : turn && index === turn.from
              ? "wiki-art-states-leaving"
              : ""
        return (
          <WikiImage
            key={state.image.assetId}
            className={`wiki-art-states-layer ${role}`.trim()}
            frameWidth={frameWidth}
            src={url}
            focus={state.image.currentVersion?.focalPoint}
            alt=""
            width={width}
            height={height}
            loading="lazy"
            decoding="async"
            onError={onFail}
          />
        )
      })}
      {turn && <span className="wiki-art-states-edge" aria-hidden="true" />}
      <span className="wiki-art-states-marks" aria-hidden="true">
        <span className="wiki-art-states-ticks">
          {states.map((state, index) => (
            <span key={state.image.assetId} data-on={index === shown || undefined}>
              {index === shown && !turn && (
                <span className="wiki-art-states-fill" style={skip} onAnimationEnd={holdEnded} />
              )}
            </span>
          ))}
        </span>
        {label && <span className="wiki-art-states-label">{label}</span>}
      </span>
    </span>
  )
}
