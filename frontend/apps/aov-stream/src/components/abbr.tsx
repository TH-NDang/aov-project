import type { ReactNode } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { InfoPip } from "@aov/ui/components/info-pip"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import "./abbr.css"

/**
 * A short form such as BO3 or T–B that says what it stands for when it is pointed at, focused or tapped, on the
 * Stream's one tip. `long` is what it stands for and `more` one line on what that means. Inside a link or a button
 * (`inside`) it cannot be a control of its own, so there it only answers the pointer and the press goes on to the link.
 * Words that are no short form, such as a verdict or a count (`plain`), look and answer the same, but are no `<abbr>`,
 * and a screen reader reads them without their long form: the page says it nearby, or the open tip describes them. A
 * short form drawn as a mark of its own, such as a plate, sets its own `className` in place of the dotted line. A phone
 * has no pointer to point with, so there a short form a tap opens carries a small "i", which says there is a whole
 * description to read: words sit on a faint chip with the "i" at its end, a plate takes the "i" inside it, and neither
 * breaks across lines. A short form whose tip only says the same more fully, such as a date or a count with its words
 * beside it (`quiet`), or one met again and again down a page, still opens on a tap but carries no "i": the mark is
 * kept for what is worth reading.
 */
export function Abbr({
  short,
  long,
  more,
  inside = false,
  plain = false,
  quiet = false,
  className = "hub-abbr",
}: {
  short: ReactNode
  long: string
  more?: string
  inside?: boolean
  plain?: boolean
  quiet?: boolean
  className?: string
}) {
  const compact = usePageLayout() === "compact"
  const asked = compact && !inside && !plain && !quiet
  // A plate is a mark of its own already; only words get the chip.
  const plate = className !== "hub-abbr"
  const Mark = plain ? "span" : "abbr"
  return (
    <Tip label={long} line={more}>
      <Mark className={asked && !plate ? `${className} hub-abbr-asked` : className} tabIndex={inside ? undefined : 0}>
        {short}
        {asked && (
          <span className="hub-abbr-mark" aria-hidden="true">
            <InfoPip size={plate ? 10 : 11} />
          </span>
        )}
        {!plain && <span className="sr-only"> ({long})</span>}
      </Mark>
    </Tip>
  )
}

/**
 * How many games a match is played over, as BO3 says it, with what it takes to win. Where it stands on every box of a
 * board (`quiet`), a phone shows its "i" only where the format is told.
 */
export function BestOf({ games, inside = false, quiet = false }: { games: number; inside?: boolean; quiet?: boolean }) {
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
  return <Abbr short={`BO${games}`} long={long} more={more} inside={inside} quiet={quiet} />
}
