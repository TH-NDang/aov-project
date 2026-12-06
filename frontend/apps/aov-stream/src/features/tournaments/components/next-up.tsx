import { formatInZone, useUserTimeZone } from "@aov/ui/lib/time-zone"
import { useStreamLocale } from "../../../components/stream-locale"
import { dayStart, type MatchDay } from "../../../lib/match-days"
import type { CompetitionMatch } from "../../../lib/match-model"
import { dayHeading, matchSides, unpairedOnDay } from "../../../lib/match-schedule"
import { dayMonthInZone, matchClock } from "../../../lib/match-time"
import { stageRounds, type RecordBoard } from "../../../lib/record-board"
import { useNow } from "../../../lib/use-now"
import "./next-up.css"

/**
 * What comes after the day shown: the next day with matches, as a ticket that shows that day in place of the one above
 * it; or, in a stage played on records, the next round whose pairings wait for the one before it to end.
 */
export function NextUp({
  next,
  matches,
  board,
  stage,
  pressed,
  onPress,
}: {
  next: MatchDay | null
  matches: CompetitionMatch[]
  board: RecordBoard | null
  stage?: string
  /** Whether the next day is the one shown above. */
  pressed: boolean
  onPress: () => void
}) {
  const { text, languageTag } = useStreamLocale()
  const zone = useUserTimeZone()
  const now = useNow()
  if (next) {
    const { near } = dayHeading(next.at, zone, now, languageTag)
    const weekday = formatInZone(next.at, zone, { weekday: "short" }, languageTag)
    const start = dayStart(next)
    const clock = start != null && matchClock(start, zone, languageTag)
    // A day of a round not paired yet has no hour to give; it says what it waits for instead.
    const waiting = !clock && unpairedOnDay(next.items).rest.length === 0
    return (
      <button type="button" className="tn-next" aria-pressed={pressed} onClick={onPress}>
        <span className="tn-next-day">
          <small>{near ?? weekday}</small>
          <b>{dayMonthInZone(next.at, zone, languageTag)}</b>
        </span>
        <span className="tn-next-what">
          <strong>
            {text(`${next.items.length} trận`, `${next.items.length} ${next.items.length === 1 ? "match" : "matches"}`)}
          </strong>
          {clock && <span>{text(`Từ ${clock}`, `From ${clock}`)}</span>}
          {waiting && <span>{text("Chờ xếp cặp", "To be paired")}</span>}
        </span>
      </button>
    )
  }
  if (!board || !stage) return null
  // The first round of the stage none of whose teams is known yet.
  const own = matches.filter(({ match }) => match.stageCode === stage)
  const roundOf = stageRounds(own)
  const unpaired = (round: number) =>
    own
      .filter((entry) => roundOf(entry) === round)
      .every((entry) => matchSides(entry, languageTag).every((side) => !side.known))
  const round = [...new Set(own.map(roundOf))].sort((x, y) => x - y).find((item) => unpaired(item))
  const open = own.filter((entry) => roundOf(entry) === round)
  if (round == null || round < 2 || !open.length) return null
  return (
    <p className="tn-next">
      <span className="tn-next-day">
        <small>{text("Lượt", "Round")}</small>
        <b>{round}</b>
      </span>
      <span className="tn-next-what">
        <strong>{text(`${open.length} trận`, `${open.length} ${open.length === 1 ? "match" : "matches"}`)}</strong>
        <span>{text(`Xếp cặp khi xong lượt ${round - 1}`, `Paired once round ${round - 1} is over`)}</span>
      </span>
    </p>
  )
}
