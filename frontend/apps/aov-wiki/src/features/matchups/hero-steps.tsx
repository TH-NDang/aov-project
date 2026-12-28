import { marketName } from "@aov/ui/lib/locale-text"
import { HeroGlyph } from "../../components/hero-glyph"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { heroOptionShort } from "../../lib/hero-classifications"
import { patchDayLabel } from "../../lib/patch-day-label"
import { StepMark, useChanges, useLanes } from "./matchup-parts"
import { MATCHUP_MARKETS, type TierStep } from "./model/matchup-file"
import { MATCHUP_SOURCES, type MatchupHero } from "./model/matchup-model"
import { hasMoved, stepName, stepOf } from "./model/matchup-tiers"
import { SOURCE_WORDS } from "./model/matchup-words"
import { useMatchupsData } from "./use-matchups"
import "./hero-steps.css"

/** Under this many picks a rate of wins says nothing. */
const PICKS_FOR_WINS = 5

/** The step of each lane by each source. */
function LaneSteps({ hero }: { hero: MatchupHero }) {
  const text = useWikiText()
  const { lane } = useLanes()
  return (
    <section>
      <h3>{text("Theo đường", "By lane")}</h3>
      <table className="wiki-matchups-steps">
        <thead>
          <tr>
            <td />
            {MATCHUP_SOURCES.map((source) => (
              <th key={source} scope="col">
                {text(...SOURCE_WORDS[source])}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {hero.lanes.map((standing) => {
            const option = lane(standing.lane)
            return (
              <tr key={standing.lane}>
                <th scope="row">
                  <span>
                    <HeroGlyph name={option.glyph} />
                    {heroOptionShort(option)}
                  </span>
                </th>
                {MATCHUP_SOURCES.map((source) => {
                  const step = stepOf(standing, source)
                  return (
                    <td key={source}>
                      {step >= 0 ? <StepMark step={step} /> : <small>{text("Chưa có", "None")}</small>}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

/** What each source has counted: the four regions, tournaments, and the players' list. */
function SourceFigures({ hero }: { hero: MatchupHero }) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const { counted } = useMatchupsData().model
  const changed = useChanges()(hero)
  const percent = (value: number, digits: number) =>
    `${value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`
  const row = (name: string, won: string, seen: string, step?: TierStep) => (
    <tr key={name}>
      <th scope="row">{name}</th>
      <td>{won}</td>
      <td>{seen}</td>
      <td>{step !== undefined && step >= 0 && <StepMark step={step} />}</td>
    </tr>
  )
  const [eventStep, year, latest] = hero.events
  const event = (name: string, [picks, bans, wins, games]: (typeof hero.events)[1], step?: TierStep) =>
    row(
      name,
      picks >= PICKS_FOR_WINS ? percent((wins / picks) * 100, 1) : "",
      games ? percent(((picks + bans) / games) * 100, 0) : "",
      step,
    )
  const listed = hero.lanes.filter(({ players }) => players >= 0).sort((a, b) => a.players - b.players)[0]
  const day = patchDayLabel(counted.listed, "UTC")
  return (
    <section>
      <h3>{text("Theo nguồn", "By source")}</h3>
      <table className="wiki-matchups-figures">
        <thead>
          <tr>
            <td />
            <th scope="col">{text("Thắng", "Wins")}</th>
            <th scope="col">{text("Chọn cấm", "Pick + ban")}</th>
            <td />
          </tr>
        </thead>
        <tbody>
          {hero.markets.map(([step, win, pick, ban], at) =>
            row(marketName(MATCHUP_MARKETS[at]!, locale), percent(win, 1), percent(pick + ban, 0), step),
          )}
          {event(text("Giải, một năm", "Events, one year"), year, eventStep)}
          {event(text(`Riêng ${counted.latestEvent}`, `${counted.latestEvent} alone`), latest)}
          {listed && (
            <tr>
              <th scope="row">{text(...SOURCE_WORDS.players)}</th>
              <td colSpan={2}>
                {hasMoved(listed)
                  ? text(
                      `${day} xếp ${stepName(listed.playersListed)}, nay`,
                      `${stepName(listed.playersListed)} on ${day}, now`,
                    )
                  : text(`Danh sách ${day}`, `List of ${day}`)}
              </td>
              <td>
                <StepMark step={listed.players} />
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {changed && <p className="wiki-matchups-none">{changed}</p>}
    </section>
  )
}

/** How strong a hero is, lane by lane and source by source. */
export function HeroSteps({ hero }: { hero: MatchupHero }) {
  return (
    <>
      <LaneSteps hero={hero} />
      <SourceFigures hero={hero} />
    </>
  )
}
