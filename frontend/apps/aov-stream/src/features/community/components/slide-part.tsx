import type { ComponentProps } from "react"
import { useDragScroll } from "@aov/ui/hooks/use-drag-scroll"
import { SlideWay } from "../../../components/slide-way"
import { useSlideEnds } from "../../../lib/use-slide-ends"
import { FeedPart } from "./feed-part"
import "./slide-part.css"

/** Cards held while the row is read, so that what stands under it does not move when they come. */
export function SlideGhosts({ count = 4 }: { count?: number }) {
  return Array.from({ length: count }, (_, at) => (
    <li key={at} aria-hidden="true">
      <span className="hub-skeleton sl-ghost" />
    </li>
  ))
}

/**
 * A part whose cards stand side by side and slide: swiped by a finger, dragged by a mouse or moved by the pair of
 * buttons beside its name. Each child is a card; `--sl-card` on `cards` is how wide one is.
 */
export function SlidePart({
  cards,
  children,
  ...part
}: { cards: string } & Omit<ComponentProps<typeof FeedPart>, "tools">) {
  const { ref, handlers } = useDragScroll<HTMLUListElement>("horizontal")
  const ends = useSlideEnds(ref)
  return (
    <FeedPart {...part} tools={<SlideWay box={ref} ends={ends} />}>
      <ul
        ref={ref}
        className={`sl ${cards}`}
        aria-label={part.name}
        {...handlers}
        onFocus={({ target }) => {
          // Browsers leave a card that is half hidden where it is. A press of the mouse must not move it either.
          if (target.matches(":focus-visible"))
            target.closest("li")?.scrollIntoView({ block: "nearest", inline: "nearest" })
        }}
      >
        {children}
      </ul>
    </FeedPart>
  )
}
