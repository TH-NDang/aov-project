import type { Division } from "@aov/community-contracts"
import { DIVISION_NAMES } from "../lib/divisions"
import { StreamIcon, type StreamIconName } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import "./division-mark.css"

const SIGNS: Record<Division, StreamIconName> = { MEN: "male", WOMEN: "female", OPEN: "everyone" }

/**
 * Whether a tournament or a team is men's or women's: the sign and the word. It draws nothing while no one has said.
 * The head of a page gives its own `names`, and says of an open tournament that both may enter.
 */
export function DivisionMark<Known extends Division>({
  division,
  names,
  size = 13,
}: {
  division?: Known | null
  names?: Record<Known, readonly [string, string]>
  size?: number
}) {
  const { text } = useStreamLocale()
  if (!division) return null
  const [vi, en] = (names ?? DIVISION_NAMES)[division]
  const mark = (
    <span className="hub-division" data-division={division.toLowerCase()} data-named={!!names || undefined}>
      <StreamIcon name={SIGNS[division]} size={size} />
      {text(vi, en)}
    </span>
  )
  return names && division === "OPEN" ? (
    <Tip label={text("Đội nam và đội nữ đều được dự", "Open to men's and women's teams")}>{mark}</Tip>
  ) : (
    mark
  )
}
