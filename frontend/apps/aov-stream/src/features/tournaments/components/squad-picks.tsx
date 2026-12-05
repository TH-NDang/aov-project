import { useEffect, useState, type RefObject } from "react"
import type { TeamContent } from "@aov/community-contracts"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import "./squad-picks.css"

export type PickedTeam = Pick<TeamContent, "name" | "shortName" | "logoUrl" | "logoDarkUrl"> & { id: string }

/** Where a row that slides sets its cards down: its start, after the room its scroll padding keeps. */
function rowStart(row: HTMLElement) {
  return row.getBoundingClientRect().left + (Number.parseFloat(getComputedStyle(row).scrollPaddingInlineStart) || 0)
}

/** The card of the row that stands nearest its start: the one in view. */
function cardInView(row: HTMLElement) {
  const start = rowStart(row)
  let nearest = 0
  let distance = Infinity
  ;[...row.children].forEach((card, index) => {
    const away = Math.abs(card.getBoundingClientRect().left - start)
    if (away < distance) [nearest, distance] = [index, away]
  })
  return nearest
}

/**
 * The logos of the teams of a row that slides, as on a phone, beside its heading: each brings its team's card to the
 * start of the row, and the one in view stands out. The row is read again as it slides.
 */
export function SquadPicks({ row, teams }: { row: RefObject<HTMLElement | null>; teams: PickedTeam[] }) {
  const { text } = useStreamLocale()
  const [current, setCurrent] = useState(0)
  useEffect(() => {
    const element = row.current
    if (!element) return
    let frame = 0
    const read = () => {
      frame = 0
      setCurrent(cardInView(element))
    }
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(read)
    }
    read()
    element.addEventListener("scroll", soon, { passive: true })
    return () => {
      element.removeEventListener("scroll", soon)
      cancelAnimationFrame(frame)
    }
  }, [row])
  const go = (index: number) => {
    const element = row.current
    const card = element?.children[index]
    if (!element || !card) return
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    // Only the row moves: the page stays where the reader is.
    element.scrollTo({
      left: element.scrollLeft + card.getBoundingClientRect().left - rowStart(element),
      behavior: calm ? "instant" : "smooth",
    })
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
