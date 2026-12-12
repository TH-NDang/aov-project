import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react"
import { useWikiContext, wikiText } from "../../../context/wiki-context"
import { placeOnRail, swellOf } from "../model/letter-rail"
import { heroRunAnchor } from "./hero-library-grid"
import "./hero-letter-rail.css"

type Letter = { key: string; label: string; count: number }
/** Where the pointer is along the column: its height in the column, and the letter it is on as a fractional place. */
type Point = { y: number; at: number; touch: boolean }

/** Where a run's index card comes to rest under the header and the pinned list heading (its scroll-margin-top), and a bit. */
const READING_LINE = 140

/**
 * The letters of the library down the right edge of a phone or a narrow window, as in a contact list. The letters near
 * the pointer or the finger swell and the letter under it shows large beside it, with how many heroes it holds. A mouse
 * resting on the column only shows; a click jumps. A finger, or a pressed mouse, jumps to each letter it slides over.
 * Between times the column lights the letter being read. It stays out of sight until the grid `gridId` is on screen.
 */
export function HeroLetterRail({ letters, gridId }: { letters: Letter[]; gridId: string }) {
  const { locale } = useWikiContext()
  const rail = useRef<HTMLElement>(null)
  const [shown, setShown] = useState(false)
  const [point, setPoint] = useState<Point | null>(null)
  const [here, setHere] = useState<string | null>(null)
  const sliding = useRef(false)
  const reached = useRef<string | null>(null)
  const release = useRef<number | undefined>(undefined)

  useEffect(() => {
    const grid = document.getElementById(gridId)
    if (!grid) return
    const observer = new IntersectionObserver(([entry]) => setShown(!!entry?.isIntersecting))
    observer.observe(grid)
    return () => observer.disconnect()
  }, [gridId])
  useEffect(() => () => window.clearTimeout(release.current), [])

  // The letter being read: the last run whose index card has passed under the header.
  useEffect(() => {
    if (!shown) return
    let frame = 0
    const follow = () => {
      frame = 0
      let current: string | null = letters[0]?.key ?? null
      for (const letter of letters) {
        const card = document.getElementById(heroRunAnchor(letter.key))
        if (!card || card.getBoundingClientRect().top > READING_LINE) break
        current = letter.key
      }
      setHere(current)
    }
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(follow)
    }
    follow()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
    }
  }, [shown, letters])

  function jumpTo(key: string, touch: boolean) {
    if (reached.current === key) return
    reached.current = key
    document.getElementById(heroRunAnchor(key))?.scrollIntoView({ block: "start" })
    // A small tick under the finger at each new letter, where the phone allows it.
    if (touch) navigator.vibrate?.(4)
  }

  /**
   * Where a height of the screen falls along the letters, from the column's own layout: the swell moves the letters
   * on screen but not their places, so the letter under the pointer stays the one it is aiming at.
   */
  function pointAt(event: PointerEvent<HTMLElement>): Point | undefined {
    const column = rail.current
    const first = column?.querySelector("button")
    if (!column || !first || !letters.length) return undefined
    const box = column.getBoundingClientRect()
    const y = event.clientY - box.top
    return {
      y,
      at: placeOnRail(y, first.offsetTop, first.offsetHeight, letters.length),
      touch: event.pointerType !== "mouse",
    }
  }

  function move(event: PointerEvent<HTMLElement>) {
    const next = pointAt(event)
    if (!next) return
    window.clearTimeout(release.current)
    setPoint(next)
    if (sliding.current) jumpTo(letters[Math.floor(next.at)]!.key, next.touch)
  }

  function lift(event: PointerEvent<HTMLElement>) {
    sliding.current = false
    reached.current = null
    // The large letter stays a moment after a finger lifts; under a mouse it stays while the mouse does.
    if (event.pointerType !== "mouse") release.current = window.setTimeout(() => setPoint(null), 450)
  }

  const pointed = point ? letters[Math.floor(point.at)] : undefined

  return (
    <nav
      ref={rail}
      className="wiki-hero-letter-rail"
      data-shown={shown || undefined}
      data-pointed={point ? (point.touch ? "touch" : "mouse") : undefined}
      aria-label={wikiText(locale, "Nhảy tới chữ cái", "Jump to a letter")}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        sliding.current = true
        reached.current = null
        event.currentTarget.setPointerCapture(event.pointerId)
        move(event)
      }}
      onPointerMove={move}
      onPointerUp={lift}
      onPointerCancel={lift}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse" && !sliding.current) setPoint(null)
      }}
    >
      {letters.map((letter, index) => (
        <button
          key={letter.key}
          type="button"
          aria-label={wikiText(
            locale,
            `${letter.label}: ${letter.count} tướng`,
            `${letter.label}: ${letter.count} ${letter.count === 1 ? "hero" : "heroes"}`,
          )}
          aria-current={letter.key === here ? "location" : undefined}
          data-pointed={letter === pointed || undefined}
          style={{ "--swell": swellOf(index, point?.at) } as CSSProperties}
          // A pointer has already jumped on its press; this is the keyboard's Enter or Space.
          onClick={(event) => {
            if (event.detail === 0) jumpTo(letter.key, false)
            reached.current = null
          }}
        >
          {letter.label}
        </button>
      ))}
      {point && pointed && (
        <span className="wiki-hero-letter-bubble" style={{ top: point.y }} aria-hidden="true">
          <b>{pointed.label}</b>
          <small>{wikiText(locale, `${pointed.count} tướng`, `${pointed.count} heroes`)}</small>
        </span>
      )}
    </nav>
  )
}
