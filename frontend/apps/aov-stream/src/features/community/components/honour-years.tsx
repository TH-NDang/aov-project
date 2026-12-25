import { Link } from "react-router"
import { RankBadge } from "@aov/ui/components/rank-badge"
import { RecordedCompetitionName } from "../../../components/competition-name"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { dayMonth } from "../../../lib/match-time"
import { awardKinds } from "../model/award-kinds"
import { bestPlace, honourTally, type AchievementGroup, type AchievementYear } from "../model/profile-records-model"
import { MedalCounts } from "./honour-tally"
import { SourceLink } from "./source-link"
import "./honour-years.css"

/**
 * What a page won, year by year: the year with its medals, then its competitions, the latest first, each with the place
 * taken and the individual awards won there.
 */
export function HonourYears({ years }: { years: AchievementYear[] }) {
  const { text } = useStreamLocale()
  return (
    <ol className="pf-years">
      {years.map(({ year, groups }) => (
        <li key={year ?? ""}>
          <header>
            <h2>{year ?? text("Chưa rõ năm", "Year not known")}</h2>
            <MedalCounts medals={honourTally(groups).medals} />
          </header>
          <ol className="pf-year-events">
            {groups.map((group) => (
              <YearEvent key={group.key} group={group} />
            ))}
          </ol>
        </li>
      ))}
    </ol>
  )
}

/** One competition of a year. Its name opens it where it is published here, else the source of the result follows it. */
function YearEvent({ group }: { group: AchievementGroup }) {
  const { text, languageTag } = useStreamLocale()
  const { title, competitionId, sourceUrl, date, placements } = group
  const place = bestPlace(group.ranks)
  const awards = awardKinds([group])
  const name = <RecordedCompetitionName name={title} id={competitionId} />
  return (
    <li>
      <span className="pf-year-mark" aria-hidden="true">
        {place ? <RankBadge place={place} size={30} /> : <StreamIcon name="trophy" size={18} />}
      </span>
      <div className="pf-year-words">
        <strong>
          {competitionId ? <Link to={`/competitions/${competitionId}`}>{name}</Link> : name}
          {sourceUrl && !competitionId && <SourceLink url={sourceUrl} />}
        </strong>
        {placements.length > 0 && <span>{placements.join(", ")}</span>}
        {awards.length > 0 && (
          <ul className="pf-year-awards" aria-label={text("Giải cá nhân", "Individual awards")}>
            {awards.map(({ kind, name, count, times }) => (
              <li key={kind}>
                {/* An award of no known kind is told by its own title alone. */}
                {kind !== "OTHER" && (
                  <span>
                    {text(...name)}
                    {count > 1 && !times.length && <b> ×{count.toLocaleString(languageTag)}</b>}
                  </span>
                )}
                {times.map((time, at) => (
                  <small key={at}>{text(...time)}</small>
                ))}
              </li>
            ))}
          </ul>
        )}
      </div>
      {date && <time dateTime={date.slice(0, 10)}>{dayMonth(date.slice(0, 10), languageTag)}</time>}
    </li>
  )
}
