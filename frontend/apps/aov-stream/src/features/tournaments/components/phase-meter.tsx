import type { MouseEvent } from "react"
import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { CompetitionClock } from "../../../components/competition-card"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionStatus, isOver } from "../../../lib/competition-model"
import { stageName } from "../../../lib/match-labels"
import { dayMonth } from "../../../lib/match-time"
import { recordBoard } from "../../../lib/record-board"
import { stagePhases, type StagePhase } from "../../../lib/stage-phases"
import { useNow } from "../../../lib/use-now"
import "./phase-meter.css"

/** Where the stages lead: the standings tab, and what opens one stage there. */
export type StageDoor = { href: string; open: (stage: string) => void }

/** A press that asks for another tab or window is left to the browser. */
const plain = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

/**
 * How far a competition on now has come, at the end of its head: the stage being played, its round where it is played
 * on records, how many of its matches are decided, a bar for every stage and the next stage. Pressing it opens the
 * stage on the standings tab. Before the start it counts the days left, and says nothing while no day is set; nor once
 * it is over, since the champion leads the page, or its badge says that it was called off.
 */
export function PhaseMeter({ view, door }: { view: CompetitionView; door: StageDoor }) {
  const { text, languageTag } = useStreamLocale()
  const now = useNow()
  const status = competitionStatus(view.content, now)
  if (isOver(status)) return null
  const phases = stagePhases(view, now)
  const current = phases.find(({ state }) => state === "NOW") ?? phases.find(({ state }) => state === "NEXT")
  if (status !== "ONGOING" || !current) {
    if (status !== "ONGOING" && !view.content.tournament.startsOn) return null
    return (
      <p className="tn-phase" data-before="">
        <strong>
          <CompetitionClock entry={view} />
        </strong>
      </p>
    )
  }
  const next = phases[phases.indexOf(current) + 1]
  const board = recordBoard(view, current.stage, now)
  const day = (value: string) => dayMonth(value, languageTag)
  const days = ({ startsOn, endsOn, undated }: StagePhase) => {
    if (!startsOn || !endsOn) return null
    if (undated) return text(`từ ${day(startsOn)}`, `from ${day(startsOn)}`)
    return startsOn === endsOn ? day(startsOn) : `${day(startsOn)} – ${day(endsOn)}`
  }
  const round = board && Math.min(board.done + 1, board.rounds)
  return (
    <Link
      className="tn-phase"
      to={door.href}
      onClick={(event) => {
        if (!plain(event)) return
        event.preventDefault()
        door.open(current.stage.code)
      }}
    >
      <span className="tn-phase-top">
        <span>
          <strong>{stageName(current.stage.name)}</strong>
          {board && round && text(`, lượt ${round}/${board.rounds}`, `, round ${round}/${board.rounds}`)}
        </span>
        <span>{text(`${current.played}/${current.matches} trận`, `${current.played}/${current.matches} matches`)}</span>
      </span>
      <span className="tn-phase-bars" aria-hidden="true">
        {phases.map((phase) => (
          <i
            key={phase.stage.code}
            data-state={phase.state}
            style={{
              flexGrow: phase.matches,
              ["--tn-phase-fill" as string]: `${(phase.played / phase.matches) * 100}%`,
            }}
          />
        ))}
      </span>
      <span className="tn-phase-foot">
        <span>{days(current)}</span>
        {next && (
          <span>
            {stageName(next.stage.name)}
            {days(next) && ` ${days(next)}`}
          </span>
        )}
      </span>
    </Link>
  )
}
