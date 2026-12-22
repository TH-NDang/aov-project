import type { MouseEvent } from "react"
import { Link } from "react-router"
import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { FoldButton } from "../../../components/fold-button"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { stageName } from "../../../lib/match-labels"
import { dayMonth } from "../../../lib/match-time"
import { stagePhases, type StagePhase } from "../../../lib/stage-phases"
import { stageResults, type StageResult } from "../../../lib/stage-results"
import { useFold } from "../../../lib/use-fold"
import { TeamTag } from "./team-tag"
import type { StageDoor } from "./phase-meter"
import { Section } from "./section"
import "./stage-journey.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { Tip } from "../../../components/stream-tip"

/** A press that asks for another tab or window is left to the browser. */
const plain = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

/** At most this many teams of a stage show before the rest fold away. */
const SHOWN = 8

/** How a team's mark reads in full when pointed at: its place in the table, its record, or its final place. */
function markWords(row: StageResult, text: (vi: string, en: string) => string) {
  if (row.kind === "record") {
    const [won, lost] = row.mark.split("–")
    return text(`Thắng ${won}, thua ${lost}`, `Won ${won}, lost ${lost}`)
  }
  if (row.kind === "place") return text(`Hạng ${row.mark} chung cuộc`, `Finished ${row.mark}`)
  return text(`Hạng ${row.mark} của bảng`, `Place ${row.mark} in the table`)
}

/** One team of a stage's results: its mark, the team, and its wins and losses where the stage was a table. */
function ResultRow({ view, row, first }: { view: CompetitionView; row: StageResult; first: boolean }) {
  const { text } = useStreamLocale()
  return (
    <li data-out={row.on === false || undefined} data-line={first || undefined}>
      {row.mark ? (
        <Tip label={markWords(row, text)}>
          <span className="tn-stageway-mark">{row.mark}</span>
        </Tip>
      ) : (
        <span className="tn-stageway-mark" />
      )}
      <TeamTag view={view} id={row.teamId} full />
      {row.record && (
        <Tip
          label={text(
            `Thắng ${row.record.won} trận, thua ${row.record.lost}`,
            `Won ${row.record.won}, lost ${row.record.lost}`,
          )}
        >
          <span className="tn-stageway-record">
            {row.record.won}–{row.record.lost}
          </span>
        </Tip>
      )}
    </li>
  )
}

/**
 * What one stage came to: every team in the order the stage ranked them, those it put out after those it sent on,
 * faded below a line. A long list folds after its first teams.
 */
function StageTeams({ view, stage }: { view: CompetitionView; stage: CompetitionStage }) {
  const { text } = useStreamLocale()
  const groups = stageResults(view, stage)
  const single = groups.length === 1 ? groups[0]!.rows : []
  const fold = useFold(single, SHOWN, `stage-results:${stage.code}`)
  const lists = groups.length === 1 ? [{ name: null, rows: fold.rows }] : groups
  // The line falls before the first team put out that follows one sent on.
  const cut = (rows: StageResult[], index: number) =>
    index > 0 && rows[index]!.on === false && rows[index - 1]!.on === true
  return (
    <>
      {lists.map(({ name, rows }) => (
        <div key={name ?? ""} className="tn-stageway-list">
          {name && <h4>{text(`Bảng ${name}`, `Group ${name}`)}</h4>}
          <ol>
            {rows.map((row, index) => (
              <ResultRow key={row.teamId} view={view} row={row} first={cut(rows, index)} />
            ))}
          </ol>
        </div>
      ))}
      {groups.length === 1 && (
        <FoldButton fold={fold} more={text(`Xem thêm ${fold.rest} đội`, `Show ${fold.rest} more teams`)} />
      )}
    </>
  )
}

/**
 * The stages of a finished competition in the order they were played: when, how many matches, and every team in the
 * order each stage left them. The name of a stage opens its table or bracket on the schedule.
 */
export function StageJourney({ view, door }: { view: CompetitionView; door: StageDoor }) {
  const { text, languageTag } = useStreamLocale()
  const phases = stagePhases(view)
  if (phases.length < 2) return null
  const day = (value: string) => dayMonth(value, languageTag)
  // When a stage was played, before its count of matches; one with a match that never got a day knows only its start.
  const when = ({ startsOn, endsOn, undated }: StagePhase) => {
    if (!startsOn || !endsOn) return null
    if (undated) return text(`từ ${day(startsOn)}`, `from ${day(startsOn)}`)
    return startsOn === endsOn ? day(startsOn) : `${day(startsOn)} – ${day(endsOn)}`
  }
  return (
    <Section title={text("Kết quả từng vòng", "Results by stage")}>
      <ol className="tn-stageway">
        {phases.map((phase) => (
          <li key={phase.stage.code}>
            <header>
              <h3>
                <Link
                  to={door.href}
                  onClick={(event) => {
                    if (!plain(event)) return
                    event.preventDefault()
                    door.open(phase.stage.code)
                  }}
                >
                  {stageName(phase.stage.name)}
                  <StreamIcon name="chevronRight" size={16} />
                </Link>
              </h3>
              <MetaFacts
                facts={[
                  {
                    key: "when",
                    icon: <StreamIcon name="calendar" size={14} />,
                    value: when(phase) && (
                      <Tip label={text("Ngày thi đấu", "Days played")}>
                        <span>{when(phase)}</span>
                      </Tip>
                    ),
                  },
                  {
                    key: "matches",
                    icon: <StreamIcon name="list" size={14} />,
                    value: (
                      <Tip label={text("Số trận của vòng", "Matches in the stage")}>
                        <span>
                          {text(
                            `${phase.matches} trận`,
                            `${phase.matches} ${phase.matches === 1 ? "match" : "matches"}`,
                          )}
                        </span>
                      </Tip>
                    ),
                  },
                ]}
              />
            </header>
            <StageTeams view={view} stage={phase.stage} />
          </li>
        ))}
      </ol>
    </Section>
  )
}
