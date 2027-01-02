import { useEffect, useRef, useState, type PointerEvent } from "react"
import { useWikiContext, wikiText } from "../../../context/wiki-context"
import { arrivalSteps, placeOnRail } from "../model/letter-rail"
import { heroRunAnchor } from "./hero-library-grid"
import "./hero-letter-rail.css"

type Letter = { key: string; label: string; count: number }
/**
 * Where the pointer is along the column: the letter it is on as a fractional place, the middle of that letter's height
 * in the column (where the tip points), and whether a finger or a pen holds it.
 */
type Point = { at: number; mid: number; touch: boolean }

/** Where a run's index card comes to rest under the header and the pinned list heading (its scroll-margin-top), and a bit. */
const READING_LINE = 140
/** How long a run the rail lands on stays lit, after its last card has started (hero-library-grid.css). */
const ARRIVAL_MS = 900
/** How far apart, one card after the next, the light starts across the run (hero-library-grid.css). */
const ARRIVAL_STEP_MS = 35
/** How much of the screen, from the bottom, the list has to cover before a column in the margin comes out. */
const MARGIN_ENTRY = 0.25

/**
 * The letters of the library down the right edge of a phone or a narrow window, as in a contact list, and in the margin
 * beside the list on a wide one. The letter under
 * the pointer or the finger lights, and a small tip beside it points at it with how many heroes it holds. The column
 * itself stays still and straight. A mouse resting on the column only shows; a click jumps. A finger, or a pressed mouse, jumps to each letter it
 * slides over, and the run it lands on lights up a moment in the list, so the eye finds it. Between times the column
 * lights the letter being read. Where it lies over the page's edge it stays out of sight until the grid `gridId` has risen
 * to where the column starts, so it never covers what stands above the list; in the margin it is there as soon as the
 * list is well in view.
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
  const lit = useRef<HTMLElement[]>([])
  const unlight = useRef<number | undefined>(undefined)
  const landed = useRef<{ key: string; at: number } | null>(null)

  useEffect(() => {
    const grid = document.getElementById(gridId)
    const column = rail.current
    if (!grid || !column) return
    let observer: IntersectionObserver | undefined
    const watch = () => {
      observer?.disconnect()
      const inMargin = column.offsetLeft >= grid.getBoundingClientRect().right
      const below = inMargin
        ? Math.round(window.innerHeight * MARGIN_ENTRY)
        : Math.max(0, Math.round(window.innerHeight - column.getBoundingClientRect().top))
      observer = new IntersectionObserver(([entry]) => setShown(!!entry?.isIntersecting), {
        rootMargin: `0px 0px -${below}px`,
      })
      observer.observe(grid)
    }
    watch()
    window.addEventListener("resize", watch)
    return () => {
      window.removeEventListener("resize", watch)
      observer?.disconnect()
    }
  }, [gridId, letters.length])
  useEffect(
    () => () => {
      window.clearTimeout(release.current)
      dim()
    },
    [],
  )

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
      // Several letters can share a row of a wide grid, and the last ones never rise to the line: the letter jumped to
      // stays lit for as long as the list rests where the jump left it.
      if (landed.current && Math.abs(window.scrollY - landed.current.at) < 2) current = landed.current.key
      else landed.current = null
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

  /** Puts out the run lit last. */
  function dim() {
    window.clearTimeout(unlight.current)
    for (const element of lit.current) {
      element.removeAttribute("data-arrived")
      element.style.removeProperty("--arrive-step")
    }
    lit.current = []
  }

  /**
   * Lights the run `key` in the grid, its index card first and each of its heroes a step later, and puts out the one
   * lit before. The marks stay only as long as the light, so a card hidden and shown again later does not light up
   * a second time.
   */
  function lightRun(key: string) {
    dim()
    const grid = document.getElementById(gridId)
    const run = grid ? Array.from(grid.querySelectorAll<HTMLElement>(`[data-run="${CSS.escape(key)}"]`)) : []
    if (!run.length) return
    // One layout read between putting out and lighting, so the same run landed on twice lights again from the start.
    void grid?.offsetWidth
    const steps = arrivalSteps(run.length)
    run.forEach((element, index) => {
      element.style.setProperty("--arrive-step", String(steps[index]))
      element.setAttribute("data-arrived", "")
    })
    lit.current = run
    unlight.current = window.setTimeout(dim, ARRIVAL_MS + Math.max(...steps) * ARRIVAL_STEP_MS)
  }

  function jumpTo(key: string, touch: boolean) {
    if (reached.current === key) return
    reached.current = key
    document.getElementById(heroRunAnchor(key))?.scrollIntoView({ block: "start" })
    landed.current = { key, at: window.scrollY }
    setHere(key)
    lightRun(key)
    // A small tick under the finger at each new letter, where the phone allows it.
    if (touch) navigator.vibrate?.(4)
  }

  /** Where a height of the screen falls along the letters, from the column's own layout. */
  function pointAt(event: PointerEvent<HTMLElement>): Point | undefined {
    const column = rail.current
    const first = column?.querySelector("button")
    if (!column || !first || !letters.length) return undefined
    const y = event.clientY - column.getBoundingClientRect().top
    const at = placeOnRail(y, first.offsetTop, first.offsetHeight, letters.length)
    return {
      at,
      mid: first.offsetTop + (Math.floor(at) + 0.5) * first.offsetHeight,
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
    // The tip stays a moment after a finger lifts; under a mouse it stays while the mouse does.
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
      {letters.map((letter) => (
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
        <span className="wiki-hero-letter-tip" style={{ top: point.mid }} aria-hidden="true">
          <b>{pointed.label}</b>
          <small>{wikiText(locale, `${pointed.count} tướng`, `${pointed.count} heroes`)}</small>
        </span>
      )}
    </nav>
  )
}
