import { useEffect, useState, type MouseEvent } from "react"
import { useLocation, useNavigate } from "react-router"
import { activeSection } from "../../lib/hero-section-position"

/** Far enough below the sticky header and the section bar that a section counts as being read once it settles. */
const READING_LINE = 140

/** Goes to a place on the page and writes it into the address, so the place can be shared. */
export function useJump() {
  const navigate = useNavigate()
  const { search } = useLocation()
  return (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    const target = document.getElementById(id)
    if (!target) return
    event.preventDefault()
    void navigate({ search, hash: `#${id}` }, { replace: true })
    // Instant on purpose: an animated scroll stops partway when pictures load in the sections it passes.
    target.scrollIntoView({ block: "start" })
    target.focus({ preventScroll: true })
  }
}

/** The place being read: the lowest one on the page whose start has passed under the header. */
export function useReadingPlace(ids: readonly string[]) {
  const [active, setActive] = useState<string>()
  const list = ids.join(" ")
  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const positions = list.split(" ").flatMap((id) => {
        const box = id ? document.getElementById(id)?.getBoundingClientRect() : undefined
        return box ? [{ id, top: box.top }] : []
      })
      // In the order the page shows them, whatever order the caller lists them in.
      positions.sort((a, b) => a.top - b.top)
      const page = document.documentElement
      const atEnd =
        page.scrollHeight > window.innerHeight && window.scrollY + window.innerHeight >= page.scrollHeight - 2
      setActive(activeSection(positions, READING_LINE, atEnd))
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
  }, [list])
  return active
}
