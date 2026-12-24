import type { CertaintyRecord } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { certaintyOf, rightPoints } from "../../../lib/forecast-model"
import "./forecast-certainty.css"

/**
 * How sure the machine is, in words: a chance of 58% and one of 75% look alike to most readers, but the first misses far
 * more often. With `record` it also says how often it was right when it was as sure as this.
 */
export function ForecastCertainty({
  chance,
  levels,
  record = false,
}: {
  chance: number
  levels: CertaintyRecord[]
  /** For a match still to come: the chance of one under way has no such record. */
  record?: boolean
}) {
  const { text } = useStreamLocale()
  const level = certaintyOf(chance, levels)
  if (!level) return null
  const right = record ? rightPoints(level) : null
  return (
    <>
      <span className="tn-certainty" data-certainty={level.certainty}>
        <span className="tn-certainty-steps" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        {
          {
            EVEN: text("Khó đoán", "Hard to call"),
            SLIGHT: text("Nghiêng nhẹ", "Leans slightly"),
            CLEAR: text("Nghiêng rõ", "Leans clearly"),
          }[level.certainty]
        }
      </span>
      {right != null && (
        <span>{text(`Ở mức này máy đoán đúng ${right}%`, `Right ${right}% of the time at this level`)}</span>
      )}
    </>
  )
}
