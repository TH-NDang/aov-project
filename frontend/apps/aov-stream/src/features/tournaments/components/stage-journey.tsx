import type { MouseEvent, ReactNode } from "react"
import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { EntityPageLink, EntityPicture } from "../../../components/go-link"
import { TeamName } from "../../../components/team-name"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionChampion } from "../../../lib/champion-model"
import { stageName } from "../../../lib/match-labels"
import { dayMonth } from "../../../lib/match-time"
import { recordBoard } from "../../../lib/record-board"
import { stagePhases, type StagePhase } from "../../../lib/stage-phases"
import type { StageDoor } from "./phase-meter"
import { Section } from "./section"
import "./stage-journey.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"

/** A press that asks for another tab or window is left to the browser. */
const plain = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

/** A team as one line of a stage says it: its logo and its name, linked. */
function Team({ view, id }: { view: CompetitionView; id: string }) {
  const team = view.content.teams[id]
  if (!team) return null
  return (
    <>
      <EntityPicture kind="TEAM" id={id}>
        <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.name} />
      </EntityPicture>
      <strong title={team.name}>
        <EntityPageLink kind="TEAM" id={id} name={team.name}>
          <TeamName wide={team.name} compact={team.shortName || team.name} />
        </EntityPageLink>
      </strong>
    </>
  )
}

/** What one stage of a finished competition came to, in one line: who won its table, who went on, who won it all. */
function StageLine({ view, phase, last }: { view: CompetitionView; phase: StagePhase; last: boolean }): ReactNode {
  const { text } = useStreamLocale()
  const table = view.content.standings.find(({ stageCode }) => stageCode === phase.stage.code)
  const leader = table?.rows.find(({ rank }) => rank === 1)
  if (leader)
    return (
      <p>
        <Team view={view} id={leader.teamId} />
        {text(`nhất bảng, ${leader.won}–${leader.lost}`, `top of the table, ${leader.won}–${leader.lost}`)}
      </p>
    )
  const board = recordBoard(view, phase.stage)
  const through = board?.lanes.filter(({ ends }) => ends === "ON").flatMap(({ teams }) => teams) ?? []
  if (through.length) return <p>{text(`${through.length} đội đi tiếp`, `${through.length} teams went through`)}</p>
  const champion = last ? competitionChampion(view)?.winner : null
  if (champion?.id)
    return (
      <p>
        <Team view={view} id={champion.id} />
        {text("vô địch", "won it")}
      </p>
    )
  return null
}

/**
 * The stages of a finished competition in the order they were played: when, how many matches, and what came of each.
 * The name of a stage opens its table or bracket on the schedule.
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
    <Section title={text("Hành trình", "The way there")}>
      <ol className="tn-stageway">
        {phases.map((phase, index) => (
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
                  { key: "when", icon: <StreamIcon name="calendar" size={14} />, value: when(phase) },
                  {
                    key: "matches",
                    icon: <StreamIcon name="list" size={14} />,
                    value: text(
                      `${phase.matches} trận`,
                      `${phase.matches} ${phase.matches === 1 ? "match" : "matches"}`,
                    ),
                  },
                ]}
              />
            </header>
            <StageLine view={view} phase={phase} last={index === phases.length - 1} />
          </li>
        ))}
      </ol>
    </Section>
  )
}
