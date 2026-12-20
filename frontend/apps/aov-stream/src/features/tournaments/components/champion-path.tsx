import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { teamPath, type PathStep } from "../../../lib/champion-path"
import { stageName } from "../../../lib/match-labels"
import { competitionMatchHref, type CompetitionMatch } from "../../../lib/match-model"
import { matchRound } from "../../../lib/match-schedule"
import "./champion-path.css"

/** One step: a stage as the place or record it ended with, or a match as the team met and the score. */
function Step({ view, step, last }: { view: CompetitionView; step: PathStep; last: boolean }) {
  const { text, languageTag } = useStreamLocale()
  if (step.kind === "stage") {
    const { mark, kind, record } = step.result
    const told = kind === "rank" ? text(`Hạng ${mark}`, `Place ${mark}`) : mark
    const won = record?.won.toLocaleString(languageTag)
    const lost = record?.lost.toLocaleString(languageTag)
    return (
      <li className="tn-crown-path-step" data-kind="stage">
        <small>{stageName(step.stage.name)}</small>
        <b>{told}</b>
        {record && <span>{text(`Thắng ${won}, thua ${lost} trận`, `Won ${won}, lost ${lost} matches`)}</span>}
      </li>
    )
  }
  const { entry, us, them } = step
  const round = matchRound(entry, languageTag)
  const score = (value: number | null | undefined) => (value == null ? "–" : value.toLocaleString(languageTag))
  return (
    <li className="tn-crown-path-step" data-kind="match" data-won={us.won || undefined} data-last={last || undefined}>
      <small>{round}</small>
      <Link to={competitionMatchHref(view.id, entry.match.key)} className="tn-crown-path-match">
        <Tip label={them.fullName}>
          <span className="tn-crown-path-logo">
            <StreamImage src={them.logoUrl} darkSrc={them.logoDarkUrl} logo name={them.name} />
          </span>
        </Tip>
        <Tip label={`${us.fullName} ${score(us.score)}–${score(them.score)} ${them.fullName}`}>
          <span className="tn-crown-path-score">
            <b>{score(us.score)}</b>–<b>{score(them.score)}</b>
          </span>
        </Tip>
      </Link>
      <span>
        {us.won ? text(`Thắng ${them.name}`, `Beat ${them.name}`) : text(`Thua ${them.name}`, `Lost to ${them.name}`)}
      </span>
    </li>
  )
}

/**
 * The way the champion went to the title, under the podium: each table or Swiss stage as the place it ended with, then
 * every match of the bracket in the order played, the last one, the final, lit. A match opens its page.
 */
export function ChampionPath({
  view,
  matches,
  teamId,
}: {
  view: CompetitionView
  matches: CompetitionMatch[]
  teamId: string
}) {
  const { text } = useStreamLocale()
  const steps = teamPath(view, matches, teamId)
  if (steps.length < 2) return null
  return (
    <section className="tn-crown-path" aria-labelledby="tn-crown-path-title">
      <h3 id="tn-crown-path-title">
        <StreamIcon name="trophy" size={15} />
        {text("Đường tới chức vô địch", "Road to the title")}
      </h3>
      <ol>
        {steps.map((step, index) => (
          <Step
            key={step.kind === "stage" ? step.stage.code : step.entry.match.key}
            view={view}
            step={step}
            last={index === steps.length - 1}
          />
        ))}
      </ol>
    </section>
  )
}
