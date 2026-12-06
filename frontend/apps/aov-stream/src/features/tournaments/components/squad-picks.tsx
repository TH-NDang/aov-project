import { useEffect, useRef, useState, type RefObject } from "react"
import type { TeamContent } from "@aov/community-contracts"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import "./squad-picks.css"

export type PickedTeam = Pick<TeamContent, "name" | "shortName" | "logoUrl" | "logoDarkUrl"> & { id: string }

/** Where a row that slides sets its cards down: its start, after the room its scroll padding keeps. */
function rowStart(row: HTMLElement) {
  return row.getBoundingClientRect().left + (Number.parseFloat(getComputedStyle(row).scrollPaddingInlineStart) || 0)
}

/**
 * Where the row stands when each card is brought to its start, as far as the row can slide: the last cards may not
 * reach the start, and where the screen holds more than one card, they share the end of the row.
 */
function cardStops(row: HTMLElement) {
  const start = rowStart(row)
  const end = row.scrollWidth - row.clientWidth
  return [...row.children].map((card) =>
    Math.max(0, Math.min(end, row.scrollLeft + card.getBoundingClientRect().left - start)),
  )
}

/** The cards in view: those whose stop is nearest where the row stands, several where they share its end. */
function cardsInView(row: HTMLElement) {
  const away = cardStops(row).map((stop) => Math.abs(stop - row.scrollLeft))
  const nearest = Math.min(...away)
  return away.flatMap((distance, index) => (distance - nearest < 1 ? [index] : []))
}

/**
 * The logos of the teams of a row that slides, as on a phone, beside its heading: each brings its team's card to the
 * start of the row, and the one in view stands out. The row is read again as it slides. A logo picked stands out at
 * once and while the row slides to its card; at the end of the row, where cards share it, it keeps standing out, as
 * does the card that holds the focus, such as the one a reader comes back to.
 */
export function SquadPicks({ row, teams }: { row: RefObject<HTMLElement | null>; teams: PickedTeam[] }) {
  const { text } = useStreamLocale()
  const [current, setCurrent] = useState(0)
  // The card of the logo picked last, and how far the row stood from it when last read; forgotten once the row
  // slides away from it and it is no longer in view.
  const picked = useRef<{ index: number; away: number } | null>(null)
  useEffect(() => {
    const element = row.current
    if (!element) return
    let frame = 0
    const read = () => {
      frame = 0
      const shown = cardsInView(element)
      const goal = picked.current
      if (goal) {
        const away = Math.abs((cardStops(element)[goal.index] ?? 0) - element.scrollLeft)
        const nearing = away <= goal.away + 1
        goal.away = away
        if (nearing || shown.includes(goal.index)) return setCurrent(goal.index)
        picked.current = null
      }
      const focused = shown.find((index) => element.children[index]?.contains(document.activeElement))
      setCurrent(focused ?? shown[0] ?? 0)
    }
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(read)
    }
    // A card that takes the focus is the reader's, whatever logo was picked before.
    const focus = () => {
      picked.current = null
      soon()
    }
    read()
    element.addEventListener("scroll", soon, { passive: true })
    element.addEventListener("focusin", focus)
    return () => {
      element.removeEventListener("scroll", soon)
      element.removeEventListener("focusin", focus)
      cancelAnimationFrame(frame)
    }
  }, [row])
  const go = (index: number) => {
    const element = row.current
    const stop = element && cardStops(element)[index]
    if (!element || stop == null) return
    picked.current = { index, away: Math.abs(stop - element.scrollLeft) }
    setCurrent(index)
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    // Only the row moves: the page stays where the reader is.
    element.scrollTo({ left: stop, behavior: calm ? "instant" : "smooth" })
  }
  return (
    <div className="tn-squad-picks" role="group" aria-label={text("Chọn đội", "Pick a team")}>
      {teams.map((team, index) => (
        <button
          key={team.id}
          type="button"
          aria-label={team.name}
          aria-current={index === current || undefined}
          onClick={() => go(index)}
        >
          <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.shortName || team.name} />
        </button>
      ))}
    </div>
  )
}
