import { useEffect } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useWikiText } from "../../context/wiki-context"
import { useDragScroll } from "@aov/ui/hooks/use-drag-scroll"
import { SideSteps } from "./side-steps"
import { useSideScroll } from "./use-side-scroll"

export interface KindChip<K extends string> {
  key: K
  label: string
}

/**
 * The kinds of video as one row of chips that scrolls sideways. The chosen one is brought into view, so a link to the
 * last kind still shows which one is open; a wide screen adds buttons at the row's ends for the chips it hides.
 */
export function KindChips<K extends string>({
  chips,
  chosen,
  onChoose,
}: {
  chips: readonly KindChip<K>[]
  chosen: K
  onChoose: (key: K) => void
}) {
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const drag = useDragScroll<HTMLDivElement>("horizontal")
  const scroll = useSideScroll(drag.ref)
  const count = chips.length

  useEffect(() => {
    const row = drag.ref.current
    const chip = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!row || !chip) return
    const box = row.getBoundingClientRect()
    const place = chip.getBoundingClientRect()
    if (place.left >= box.left && place.right <= box.right) return
    row.scrollBy({ left: place.left + place.width / 2 - (box.left + box.width / 2) })
  }, [drag.ref, chosen, count])

  return (
    <div className="wiki-vids-chips-frame" data-start={scroll.atStart} data-end={scroll.atEnd}>
      <div
        ref={drag.ref}
        className="wiki-vids-chips"
        role="group"
        aria-label={text("Loại video", "Kind of video")}
        {...drag.handlers}
      >
        {chips.map((chip) => (
          <button key={chip.key} type="button" aria-pressed={chosen === chip.key} onClick={() => onChoose(chip.key)}>
            {chip.label}
          </button>
        ))}
      </div>
      {wide && <SideSteps scroll={scroll} className="wiki-vids-chips-steps" />}
    </div>
  )
}
