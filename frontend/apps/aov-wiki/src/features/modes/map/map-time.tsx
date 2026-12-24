import { clock } from "@aov/ui/lib/battle-map"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import { momentName } from "./map-layer-model"

/** A time of the match as its clock shows it, with a card that says so in words: "15:00" alone reads as an hour too. */
export function MatchTime({
  seconds,
  press,
}: {
  seconds: number
  /** Opens the card on a tap as well, where the time is not part of a button. */
  press?: boolean
}) {
  const text = useWikiText()
  return (
    <WikiTip title={text(...momentName(seconds))} press={press} side="bottom">
      <time dateTime={`PT${seconds}S`}>{clock(seconds)}</time>
    </WikiTip>
  )
}
