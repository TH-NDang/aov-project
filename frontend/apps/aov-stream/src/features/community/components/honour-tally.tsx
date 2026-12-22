import { RankBadge } from "@aov/ui/components/rank-badge"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import "./honour-tally.css"

/** What each medal is called, the first place's first. */
const MEDALS: [vi: string, en: string][] = [
  ["vô địch", "won"],
  ["á quân", "runner-up"],
  ["hạng ba", "third place"],
]

/** The medals of a run as small coins, each with how many; nothing without one. */
export function MedalCounts({ medals }: { medals: number[] }) {
  const { text } = useStreamLocale()
  if (!medals.some(Boolean)) return null
  return (
    <ul className="pf-medals">
      {medals.map((count, at) =>
        count ? (
          <li key={at}>
            <RankBadge place={at + 1} size={22} />
            {count > 1 && <span aria-hidden="true">×{count}</span>}
            <span className="sr-only">{`${count} ${text(...MEDALS[at]!)}`}</span>
          </li>
        ) : null,
      )}
    </ul>
  )
}

/** Everything a page won in one line: titles, second and third places, then the individual awards. */
export function HonourTally({ medals, awards }: { medals: number[]; awards: number }) {
  const { text, languageTag } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  if (!medals.some(Boolean) && !awards) return null
  return (
    <dl className="pf-tally">
      {medals.map((count, at) =>
        count ? (
          <div key={at}>
            <dt>{text(...MEDALS[at]!)}</dt>
            <dd>
              <RankBadge place={at + 1} size={compact ? 30 : 36} />
              {count.toLocaleString(languageTag)}
            </dd>
          </div>
        ) : null,
      )}
      {awards > 0 && (
        <div>
          <dt>{text("giải cá nhân", awards === 1 ? "award" : "awards")}</dt>
          <dd>
            <span className="pf-tally-award">
              <StreamIcon name="trophy" size={20} />
            </span>
            {awards.toLocaleString(languageTag)}
          </dd>
        </div>
      )}
    </dl>
  )
}
