import { WikiIcon } from "../../components/wiki-icon"
import { useWikiText } from "../../context/wiki-context"
import type { SideScroll } from "./use-side-scroll"

/** Two buttons that move a row sideways, for a mouse; a phone swipes it. */
export function SideSteps({ scroll, className }: { scroll: SideScroll; className: string }) {
  const text = useWikiText()
  if (scroll.atStart && scroll.atEnd) return null
  return (
    <span className={className}>
      <button type="button" aria-label={text("Lùi", "Back")} disabled={scroll.atStart} onClick={() => scroll.move(-1)}>
        <WikiIcon name="chevronLeft" size={18} />
      </button>
      <button type="button" aria-label={text("Tiếp", "Next")} disabled={scroll.atEnd} onClick={() => scroll.move(1)}>
        <WikiIcon name="chevronRight" size={18} />
      </button>
    </span>
  )
}
