import { Link } from "react-router"
import type { ProfileHistory } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { RankBadge } from "@aov/ui/components/rank-badge"
import { RecordedCompetitionName } from "../../../components/competition-name"
import { ReferenceText } from "../../../components/reference-text"
import { useStreamLocale } from "../../../components/stream-locale"
import { dayRange, formatDay } from "../../../components/community-ui"
import { bestPlace, type AchievementGroup, type CompetitionLinks } from "../model/profile-records-model"
import { SourceLink } from "./source-link"

// ---------- Achievements ----------

/**
 * The places a page took as rows: the medal or the number, then the competition. It opens where it is published here,
 * and its page holds the sources; one that is not keeps the source of the result after its name.
 */
export function AchievementRows({ groups }: { groups: AchievementGroup[] }) {
  return (
    <ol className="pf-rows" data-marked="">
      {groups.map((group) => (
        <li key={group.key}>
          <span className="pf-row-mark" aria-hidden="true">
            <RankBadge place={bestPlace(group.ranks) ?? "–"} size={30} />
          </span>
          <div className="pf-row-text">
            <strong>
              {group.competitionId ? (
                <Link to={`/competitions/${group.competitionId}`}>
                  <RecordedCompetitionName name={group.title} id={group.competitionId} />
                </Link>
              ) : (
                <RecordedCompetitionName name={group.title} />
              )}
              {group.sourceUrl && !group.competitionId && <SourceLink url={group.sourceUrl} />}
            </strong>
            <span>{group.placements.join(", ")}</span>
          </div>
          {group.date && (
            <time className="pf-row-date" dateTime={group.date.slice(0, 10)}>
              {formatDay(group.date)}
            </time>
          )}
        </li>
      ))}
    </ol>
  )
}

// ---------- Career and history ----------

/** Words of a step that open a page the step records, or that link what they name when it records none. */
function StepWords({ to, words, about }: { to: string | null | undefined; words: string; about?: string }) {
  return to ? <Link to={to}>{words}</Link> : <ReferenceText text={words} about={about ? [about] : undefined} />
}

/** History rows shown at first and added each time the reader reaches the end of the list. */
const HISTORY_STEP = 20

/**
 * Career steps and milestones as rows, revealed as the reader scrolls. A step names a competition, which opens it when
 * it is published here, and often a team after " · ", which opens the page the step relates to. A step that records
 * its competition's id is matched by that id only; one that does not is matched by name or dates. Words that open
 * nothing link the records they name; `about` is the page the steps belong to, which they never link.
 */
export function HistoryRows({
  items,
  links,
  about,
}: {
  items: ProfileHistory[]
  links: CompetitionLinks
  about?: string
}) {
  const { text } = useStreamLocale()
  const revealed = useRevealedRows(items, String(items.length), HISTORY_STEP)
  return (
    <>
      <ol className="pf-rows">
        {revealed.rows.map((item, index) => {
          const [event = item.title, ...rest] = item.title.split(" · ")
          const party = rest.join(", ")
          const related = item.relatedPageId ? `/pages/${item.relatedPageId}` : null
          const competition = item.tournamentId
            ? links.name(item.tournamentId) && item.tournamentId
            : links.find(event, item.startsOn, item.endsOn)
          const eventFallback = !party && !item.role ? related : null
          const dates = item.startsOn || item.endsOn ? dayRange(item.startsOn, item.endsOn) : null
          return (
            <li key={index}>
              <div className="pf-row-text">
                <strong>
                  <RecordedCompetitionName
                    name={event}
                    id={competition}
                    write={(words) => (
                      <StepWords
                        to={competition ? `/competitions/${competition}` : eventFallback}
                        words={words}
                        about={about}
                      />
                    )}
                  />
                  {item.sourceUrl && !competition && <SourceLink url={item.sourceUrl} />}
                </strong>
                {party && (
                  <span>
                    <StepWords to={related} words={party} about={about} />
                  </span>
                )}
                {item.role && (
                  <span>
                    <StepWords to={party ? null : related} words={item.role.split(" · ").join(", ")} about={about} />
                  </span>
                )}
              </div>
              {dates && <span className="pf-row-date">{dates}</span>}
            </li>
          )
        })}
      </ol>
      <InfiniteScroll query={revealed.loader} label={text("Đang hiện thêm mốc", "Showing more milestones")} />
    </>
  )
}
