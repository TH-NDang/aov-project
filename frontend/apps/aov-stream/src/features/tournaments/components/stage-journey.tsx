import type { ReactNode } from "react"
import type { CompetitionView } from "@aov/community-contracts"
import { EntityPageLink } from "../../../components/go-link"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionChampion } from "../../../lib/champion-model"
import { stageName } from "../../../lib/match-labels"
import { dayMonth } from "../../../lib/match-time"
import { recordBoard } from "../../../lib/record-board"
import { stagePhases, type StagePhase } from "../../../lib/stage-phases"
import { Section } from "./section"
import "./stage-journey.css"

/** A team as one line of a stage says it: its logo and its name, linked. */
function Team({ view, id }: { view: CompetitionView; id: string }) {
  const team = view.content.teams[id]
  if (!team) return null
  return (
    <>
      <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.name} />
      <strong>
        <EntityPageLink kind="TEAM" id={id} name={team.name} />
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

/** The stages of a finished competition in the order they were played: when, how many matches, and what came of each. */
export function StageJourney({ view }: { view: CompetitionView }) {
  const { text, languageTag } = useStreamLocale()
  const phases = stagePhases(view)
  if (phases.length < 2) return null
  const day = (value: string) => dayMonth(value, languageTag)
  return (
    <Section title={text("Hành trình", "The way there")}>
      <ol className="tn-stageway">
        {phases.map((phase, index) => (
          <li key={phase.stage.code}>
            <header>
              <h3>{stageName(phase.stage.name)}</h3>
              <span>
                {phase.startsOn && phase.endsOn && `${day(phase.startsOn)} – ${day(phase.endsOn)} · `}
                {text(`${phase.matches} trận`, `${phase.matches} ${phase.matches === 1 ? "match" : "matches"}`)}
              </span>
            </header>
            <StageLine view={view} phase={phase} last={index === phases.length - 1} />
          </li>
        ))}
      </ol>
    </Section>
  )
}
