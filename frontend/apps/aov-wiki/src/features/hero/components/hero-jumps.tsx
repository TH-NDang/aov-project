import { useLayoutEffect, useRef, useState } from "react"
import { SlideRow } from "../../../components/slide-row"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiText } from "../../../context/wiki-context"
import { presentJumps, type HeroJump } from "../model/hero-sections"
import { goToSection } from "./hero-section-nav"
import "./hero-jumps.css"

/**
 * A phone's way from the hero's name to the page's main parts: one row of chips right under the artwork, one for each
 * part the page has (skills, builds, skins, videos), in the page's order. It scrolls away with the page; a part that
 * loads later or turns out empty adds or drops its chip.
 */
export function HeroJumps() {
  const text = useWikiText()
  const bar = useRef<HTMLElement>(null)
  const [jumps, setJumps] = useState<readonly HeroJump[]>([])

  // Measured before the first paint, so the parts already drawn have their chips at once and nothing moves under them.
  useLayoutEffect(() => {
    const page = bar.current?.parentElement
    if (!page) return
    const read = () =>
      setJumps((current) => {
        const next = presentJumps((id) => document.getElementById(id) !== null)
        return next.map((jump) => jump.id).join() === current.map((jump) => jump.id).join() ? current : next
      })
    read()
    const observer = new MutationObserver(read)
    observer.observe(page, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [])

  const label = text("Đến phần", "Jump to")
  return (
    <nav ref={bar} className="wiki-hero-jumps-bar" aria-label={label} hidden={!jumps.length}>
      <SlideRow as="ul" className="wiki-hero-jumps-frame" row={{ className: "wiki-hero-jumps" }}>
        {jumps.map(({ id, vi, en, icon }) => (
          <li key={id}>
            <a
              className="wiki-hero-jump"
              href={`#${id}`}
              onClick={(event) => {
                event.preventDefault()
                goToSection(id)
              }}
            >
              <WikiIcon name={icon} size={18} />
              {text(vi, en)}
            </a>
          </li>
        ))}
      </SlideRow>
    </nav>
  )
}
