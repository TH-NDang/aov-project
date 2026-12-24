import type { CertaintyRecord } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { certaintyOf } from "../../../lib/forecast-model"
import "./forecast-certainty.css"

/**
 * How sure the machine is, in words: a chance of 58% and one of 75% look alike to most readers, but the first misses far
 * more often. Before the match it also says how often it was right when it was as sure as this; the chance of a match
 * under way (`playing`) has no such record.
 */
export function ForecastCertainty({
  chance,
  levels,
  playing = false,
}: {
  chance: number
  levels: CertaintyRecord[]
  playing?: boolean
}) {
  const { text } = useStreamLocale()
  const level = certaintyOf(chance, levels)
  if (!level) return null
  const { certainty, right, total } = level
  const words = {
    EVEN: text("Khó đoán", "Hard to call"),
    SLIGHT: text("Nghiêng nhẹ", "Leans slightly"),
    CLEAR: text("Nghiêng rõ", "Leans clearly"),
  }[certainty]
  const about = {
    EVEN: text("Hai đội gần như ngang nhau.", "The teams are nearly even."),
    SLIGHT: text("Một đội nhỉnh hơn, nhưng vẫn dễ đổi chiều.", "One team is a little ahead, and it may well turn."),
    CLEAR: text("Một đội mạnh hơn hẳn theo các ván đã đấu.", "One team is well ahead by the games played so far."),
  }[certainty]
  const record =
    !playing && total > 0
      ? text(
          ` Một năm qua, chắc cỡ này máy đoán đúng ${right}/${total} trận.`,
          ` In the last year, when this sure, it was right in ${right} of ${total} matches.`,
        )
      : ""
  return (
    <Tip label={words} line={about + record}>
      <span className="tn-certainty" data-certainty={certainty} tabIndex={0}>
        <span className="tn-certainty-steps" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        {words}
      </span>
    </Tip>
  )
}
