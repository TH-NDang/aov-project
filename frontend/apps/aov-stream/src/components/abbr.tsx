import { useRef, useState, type ReactNode } from "react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@aov/ui/components/tooltip"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import "./abbr.css"

/**
 * A short form such as BO3 or T–B that says what it stands for when it is pointed at, focused or tapped, in the site's
 * own look. `long` is what it stands for and `more` one line on what that means. Inside a link or a button (`inside`) it
 * cannot be a control of its own, so there it only answers the pointer and the press goes on to the link. Words that
 * are no short form, such as a verdict or a count (`plain`), look and answer the same, but are no `<abbr>`, and a
 * screen reader reads them without their long form: the page says it nearby, or the open tip describes them. A short
 * form drawn as a mark of its own, such as a plate, sets its own `className` in place of the dotted line. A phone has
 * no pointer to point with, so there a short form a tap opens carries a small "i", which says there is a whole
 * description to read: words sit on a faint chip with the "i" at its end, a plate takes the "i" inside it, and neither
 * breaks across lines.
 */
export function Abbr({
  short,
  long,
  more,
  inside = false,
  plain = false,
  className = "hub-abbr",
}: {
  short: ReactNode
  long: string
  more?: string
  inside?: boolean
  plain?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const compact = usePageLayout() === "compact"
  const asked = compact && !inside && !plain
  // A plate is a mark of its own already; only words get the chip.
  const plate = className !== "hub-abbr"
  // A press first closes an open tip, so whether it was open is read before that.
  const wasOpen = useRef(false)
  const Mark = plain ? "span" : "abbr"
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <Mark
          className={asked && !plate ? `${className} hub-abbr-asked` : className}
          tabIndex={inside ? undefined : 0}
          onPointerDown={() => (wasOpen.current = open)}
          onClick={
            inside
              ? undefined
              : (event) => {
                  event.preventDefault()
                  setOpen(!wasOpen.current)
                }
          }
        >
          {short}
          {asked && (
            <span className="hub-abbr-mark" aria-hidden="true">
              <StreamIcon name="info" size={plate ? 10 : 12} />
            </span>
          )}
          {!plain && <span className="sr-only"> ({long})</span>}
        </Mark>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={6} collisionPadding={8} className="hub-abbr-tip">
        <b>{long}</b>
        {more && <span>{more}</span>}
      </TooltipContent>
    </Tooltip>
  )
}

/** How many games a match is played over, as BO3 says it, with what it takes to win. */
export function BestOf({ games, inside = false }: { games: number; inside?: boolean }) {
  const { text } = useStreamLocale()
  const need = Math.floor(games / 2) + 1
  const [long, more] =
    games <= 1
      ? [text("Đấu 1 ván", "One game"), text("Thắng ván đó là thắng trận.", "Whoever wins it wins the match.")]
      : games % 2 === 0
        ? [
            text(`Đấu đủ ${games} ván`, `All ${games} games are played`),
            text("Trận có thể hòa.", "The match can end in a draw."),
          ]
        : [
            text(`Thắng ${need} trong ${games} ván`, `First to ${need} of ${games} games`),
            text(`Đội thắng ${need} ván trước là thắng trận.`, `The first team to win ${need} games wins the match.`),
          ]
  return <Abbr short={`BO${games}`} long={long} more={more} inside={inside} />
}
