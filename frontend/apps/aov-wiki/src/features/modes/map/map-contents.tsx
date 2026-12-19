import { useEffect, useRef, useState, type ReactNode } from "react"
import { MapGlyph } from "@aov/ui/components/battle-map-glyph"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { CATEGORY_NAMES, type Category, type Glyph, type MapContent } from "@aov/ui/lib/battle-map"
import { useWikiText } from "../../../context/wiki-context"
import "./map-contents.css"

/** The parts of the map page, top to bottom: the kinds of places, then the lanes, then the match tempo. */
export type MapPart = Category | "lanes" | "tempo"

/** The kinds of places in the order the page lists them: the big monsters first, the small print last. */
export const PLACE_PARTS: readonly Category[] = ["EPIC", "MINION", "STRUCTURE", "MONSTER", "MECHANIC"]

/** The element id of a part, so the contents and old links can scroll to it. */
export const partId = (part: MapPart) => `wiki-map-part-${part.toLowerCase()}`

const PART_GLYPHS: Record<Category, Glyph> = {
  EPIC: "DRAGON",
  MINION: "MINION",
  STRUCTURE: "TOWER",
  MONSTER: "MONSTER",
  MECHANIC: "EYE",
}

/** The parts this map has, so the contents never lists an empty one. */
export function mapParts(content: MapContent): MapPart[] {
  const places = PLACE_PARTS.filter((category) => content.objects.some((object) => object.category === category))
  return [
    ...places,
    ...(content.lanes.length ? ["lanes" as const] : []),
    ...(content.tempo.length ? ["tempo" as const] : []),
  ]
}

export function goToPart(part: MapPart) {
  // Instant on purpose: an animated scroll stops partway when the pictures load in the parts it passes.
  document.getElementById(partId(part))?.scrollIntoView({ block: "start" })
}

/**
 * The part being read: the last one whose top has passed under the contents bar. None while the reader is still above
 * the first, so the board shows every place on arrival.
 */
export function useReadPart(parts: readonly MapPart[], line: number) {
  const [read, setRead] = useState<MapPart | null>(null)
  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const page = document.documentElement
      const atEnd =
        page.scrollHeight > window.innerHeight && window.scrollY + window.innerHeight >= page.scrollHeight - 2
      const passed = parts.filter(
        (part) => (document.getElementById(partId(part))?.getBoundingClientRect().top ?? Infinity) <= line,
      )
      setRead(atEnd && passed.length ? parts.at(-1)! : (passed.at(-1) ?? null))
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
    }
  }, [parts, line])
  return read
}

function PartIcon({ part }: { part: MapPart }) {
  if (part === "lanes") return <HeroLaneIcon lane="MID" size={16} />
  if (part === "tempo")
    return (
      <svg
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2.5 2.5M9 2.5h6" strokeLinecap="round" />
      </svg>
    )
  return <MapGlyph glyph={PART_GLYPHS[part]} size={16} />
}

export function partName(part: MapPart): readonly [string, string] {
  if (part === "lanes") return ["Đường", "Lanes"]
  if (part === "tempo") return ["Nhịp điệu", "Tempo"]
  return CATEGORY_NAMES[part]
}

/**
 * The page's contents as one bar that stays under the header: a chip per part with its mark, the one being read lit.
 * On phones it runs edge to edge and swipes, keeping the lit chip in view.
 */
export function MapContents({
  parts,
  read,
  end,
}: {
  parts: readonly MapPart[]
  read: MapPart | null
  end?: ReactNode
}) {
  const text = useWikiText()
  const bar = useRef<HTMLElement>(null)
  useEffect(() => {
    const chip = read && bar.current?.querySelector<HTMLElement>(`[data-part="${read}"]`)
    const strip = chip?.parentElement?.parentElement
    if (!chip || !strip || strip.scrollWidth <= strip.clientWidth) return
    strip.scrollTo({ left: chip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2 })
  }, [read])
  return (
    <nav ref={bar} className="wiki-map-contents" data-under-header aria-label={text("Trên trang này", "On this page")}>
      <ul>
        {parts.map((part) => (
          <li key={part}>
            <a
              href={`#${partId(part)}`}
              data-part={part}
              aria-current={part === read ? "location" : undefined}
              onClick={(event) => {
                event.preventDefault()
                goToPart(part)
              }}
            >
              <PartIcon part={part} />
              {text(...partName(part))}
            </a>
          </li>
        ))}
      </ul>
      {end}
    </nav>
  )
}
