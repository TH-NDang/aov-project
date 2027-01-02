import { KillMark } from "../../../components/kill-mark"
import { ObjectiveMark } from "../../../components/objective-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { clock } from "../../../lib/tournament-model"
import type { countsAt } from "../../../lib/watch-place"
import type { WatchTeam } from "../../../lib/watch-types"
import { KIND_NAMES } from "../../../lib/watch-words"
import "./watch-versus.css"

/**
 * What both teams took over the whole game, face to face between their columns: each kind once, its sign in the middle,
 * the count of the team on the left before it and of the one on the right after it, the larger one lit. Paler where
 * the record stops before the game does. Pointed at, a kind says both counts in words.
 */
export function WatchVersus({
  names,
  counts,
  order: [left, right],
}: {
  /** How the sentence of each kind calls the teams. */
  names: Record<WatchTeam, string>
  counts: ReturnType<typeof countsAt>
  order: [WatchTeam, WatchTeam]
}) {
  const { text } = useStreamLocale()
  const behind =
    counts.upTo == null ? null : text(`Mới ghi tới ${clock(counts.upTo)}.`, `Recorded up to ${clock(counts.upTo)}.`)
  return (
    <ul
      className="tn-room-versus"
      data-behind={behind != null || undefined}
      aria-label={text("Hai đội đã lấy", "What both teams took")}
    >
      {counts.kinds.map((kind) => {
        const a = counts[left][kind] ?? 0
        const b = counts[right][kind] ?? 0
        const said = `${text(...KIND_NAMES[kind])}: ${names[left]} ${a}, ${names[right]} ${b}.`
        return (
          <Tip key={kind} label={behind ? `${said} ${behind}` : said}>
            <li>
              <span className="sr-only">{said}</span>
              <b aria-hidden="true" data-more={a > b || undefined} data-none={a === 0 || undefined}>
                {a}
              </b>
              {kind === "KILL" ? (
                <KillMark size={16} />
              ) : kind === "NOTE" ? (
                <StreamIcon name="flag" size={16} />
              ) : (
                <ObjectiveMark objective={kind} size={16} />
              )}
              <b aria-hidden="true" data-more={b > a || undefined} data-none={b === 0 || undefined}>
                {b}
              </b>
            </li>
          </Tip>
        )
      })}
    </ul>
  )
}
