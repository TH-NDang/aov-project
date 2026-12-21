import type { CompetitionView } from "@aov/community-contracts"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { Abbr, BestOf } from "../../../components/abbr"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import type { CompetitionMatch } from "../../../lib/match-model"
import { dayMonth, matchClock } from "../../../lib/match-time"
import { groupHolds, type SwissExit, type SwissGroup } from "../../../lib/swiss-map"
import { DayWhen } from "./day-when"
import { SwissMatch, type SwissPeek } from "./swiss-match"
import { TeamTag } from "./team-tag"
import { Tip } from "../../../components/stream-tip"
import "./swiss-frames.css"

/** A record as the sheet writes it, which also names its frame for the lines between the rounds. */
export const swissRecord = (won: number, lost: number) => `${won}-${lost}`

/** The team followed through the sheet, and whether this is the frame where it stands now. */
type Followed = { followed: string | null; here: boolean }

/** How a frame stands while a team is followed: lit where it holds the team, stepped back otherwise. */
const followOf = (followed: string | null, on: boolean) => (followed ? (on ? "on" : "off") : undefined)

/**
 * A group of a round in a frame of its own. The group's tag heads it once, with its record and best-of; under it every day
 * it plays has a quieter line of its own, the weekday and date, before a line for each of that day's matches, drawn or
 * not. The teams that wait to be drawn close it. The lines of the sheet meet the frame level with its tag.
 */
export function SwissGroupFrame({
  view,
  group,
  now,
  today,
  onPeek,
  followed,
  here,
}: Followed & {
  view: CompetitionView
  group: SwissGroup
  now: number
  today: string
  onPeek?: SwissPeek
}) {
  const { text, languageTag } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const lean = group.won > group.lost ? "up" : group.won < group.lost ? "down" : "even"
  const teams = view.content.teams
  const sittings = group.sittings.length ? group.sittings : [{ day: null, bestOf: group.bestOf, matches: [] }]
  const mixed = group.bestOf.length > 1
  // How many matches a day holds and the hours they start, in the reader's zone, for the tip of its date.
  const hoursOf = (matches: CompetitionMatch[]) => {
    if (!matches.length) return undefined
    const starts = matches
      .map(({ match }) => Date.parse(match.scheduledAt ?? ""))
      .filter((at) => !Number.isNaN(at))
      .sort((a, b) => a - b)
    const count = text(`${matches.length} trận`, `${matches.length} ${matches.length === 1 ? "match" : "matches"}`)
    if (!starts.length) return text(`${count}, chưa có giờ`, `${count}, hours to come`)
    const [first, last] = [starts[0], starts.at(-1)!].map((at) => matchClock(at, timeZone, languageTag))
    const hours = first === last ? first : `${first}–${last}`
    return text(`${count}, ${hours} theo giờ của bạn`, `${count}, ${hours} your time`)
  }
  return (
    <div
      className="tn-swiss-record"
      data-lean={lean}
      data-record={swissRecord(group.won, group.lost)}
      data-follow={followOf(followed, !!followed && groupHolds(group, followed))}
      data-now={here || undefined}
    >
      <header className="tn-swiss-tag">
        <strong>
          <small>{text("Nhóm", "Group")}</small>
          <Abbr
            short={`${group.won}–${group.lost}`}
            long={text(`Nhóm ${group.won} thắng, ${group.lost} thua`, `Group of ${group.won} won, ${group.lost} lost`)}
            quiet
          />
        </strong>
        {!mixed && group.bestOf[0] != null && (
          <span>
            <BestOf games={group.bestOf[0]} quiet />
          </span>
        )}
      </header>
      {sittings.map((sitting, index) => (
        <section key={sitting.day ?? "open"} className="tn-swiss-sitting" data-sitting="">
          {(sitting.day || mixed) && (
            <h4 className="tn-swiss-day" data-today={sitting.day === today || undefined}>
              {sitting.day && (
                <time dateTime={sitting.day}>
                  <span>
                    <DayWhen day={sitting.day} today={today} more={hoursOf(sitting.matches)} />
                  </span>
                  {dayMonth(sitting.day, languageTag)}
                </time>
              )}
              {mixed &&
                sitting.bestOf.map((games) => (
                  <small key={games}>
                    <BestOf games={games} quiet />
                  </small>
                ))}
            </h4>
          )}
          {sitting.matches.length > 0 && (
            <ul>
              {sitting.matches.map((entry) => (
                <SwissMatch key={entry.match.key} entry={entry} now={now} followed={followed} onPeek={onPeek} />
              ))}
            </ul>
          )}
          {index === sittings.length - 1 && group.waiting.length > 0 && (
            <p className="tn-swiss-waiting">
              <span>{text("Chờ bốc cặp", "To be drawn")}</span>
              {group.waiting.map((id) => {
                const team = teams[id]
                const name = team?.shortName || team?.name || id
                return (
                  <Tip key={id} label={team?.name ?? name}>
                    <span data-on={id === followed || undefined}>
                      <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={name} />
                      <span className="sr-only">{name}</span>
                    </span>
                  </Tip>
                )
              })}
            </p>
          )}
        </section>
      ))}
    </div>
  )
}

/**
 * A record that ends a team's stage, as the sheet's "3-0 Qualified", in a frame of its own: a solid tag, then a line with
 * the teams that reached it and a slot for every place still open.
 */
export function SwissExitFrame({
  view,
  exit,
  followed,
  here,
}: Followed & {
  view: CompetitionView
  exit: SwissExit
}) {
  const { text } = useStreamLocale()
  const open = Math.max(0, exit.places - exit.teams.length)
  return (
    <section
      className="tn-swiss-exit"
      data-ends={exit.ends}
      data-record={swissRecord(exit.won, exit.lost)}
      data-follow={followOf(followed, !!followed && exit.teams.includes(followed))}
      data-now={here || undefined}
    >
      <header>
        <strong>{`${exit.won}–${exit.lost}`}</strong>
        <span>{exit.ends === "ON" ? text("Đi tiếp", "Through") : text("Bị loại", "Out")}</span>
      </header>
      <ul>
        {exit.teams.map((team) => (
          <li key={team} data-on={team === followed || undefined}>
            <TeamTag view={view} id={team} small />
          </li>
        ))}
        {Array.from({ length: open }, (_, index) => (
          <Tip key={`open-${index}`} label={text("Chờ đội", "To be decided")}>
            <li data-open="">
              <span className="sr-only">{text("Chờ đội", "To be decided")}</span>
            </li>
          </Tip>
        ))}
      </ul>
    </section>
  )
}
