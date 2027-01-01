import { HeroGlyph } from "../../components/hero-glyph"
import type { Peek } from "../../components/piece-peek"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { heroPiece } from "./matchup-card"
import { GamePartsMark, MatchupFace, useChanges, useLanes } from "./matchup-parts"
import { partnersOf, type MatchupHero } from "./model/matchup-model"
import { LANES } from "./model/matchup-tiers"
import { GAME_PARTS, PHASES } from "./model/matchup-words"
import { useMatchupsData } from "./use-matchups"
import "./hero-play.css"

/** Under this many tournament picks in a year the share of each lane says nothing. */
const PICKS_FOR_SHARES = 20

/** The lanes a hero can take, with how often tournaments send it there. */
function PlayedLanes({ hero }: { hero: MatchupHero }) {
  const text = useWikiText()
  const { lane } = useLanes()
  const all = hero.picks.reduce((sum, picks) => sum + picks, 0)
  const told = all >= PICKS_FOR_SHARES
  return (
    <section>
      <h3>{text("Đường hợp", "Suited lanes")}</h3>
      <ul className="wiki-matchups-played">
        {hero.lanes.map((standing) => {
          const option = lane(standing.lane)
          const share = Math.round((hero.picks[LANES.indexOf(standing.lane)]! / all) * 100)
          return (
            <li key={standing.lane}>
              <HeroGlyph name={option.glyph} />
              <span>{option.label}</span>
              {told && (
                <>
                  <i aria-hidden="true">
                    <i style={{ width: `${share}%` }} />
                  </i>
                  <b>{share}%</b>
                </>
              )}
            </li>
          )
        })}
      </ul>
      <p className="wiki-matchups-none">
        {told
          ? text(`Trong ${all} ván ở giải một năm qua.`, `Of ${all} tournament games in the past year.`)
          : text(`Theo tuyển thủ, ở giải mới ra ${all} ván.`, `By pro players, only ${all} tournament games so far.`)}
      </p>
    </section>
  )
}

/** A rate this far from half reaches the edge of the chart. */
const REACH = 11
const HEIGHT = 88

/** How often the hero wins by how long the game lasted, the strength of both teams taken out. */
function StrongWhen({ hero }: { hero: MatchupHero }) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const changed = useChanges()(hero)
  const [when, parts, since] = hero.phase
  const phase = when && PHASES[when]
  const across = (at: number) => (100 / parts.length) * (at + 0.5)
  const down = (win: number) => HEIGHT / 2 - (Math.max(-REACH, Math.min(REACH, win - 50)) / REACH) * (HEIGHT / 2 - 11)
  const rate = (win: number) => `${Math.round(win).toLocaleString(locale)}%`
  return (
    <section>
      <h3>{text("Mạnh lúc nào", "When it is strong")}</h3>
      {!phase ? (
        <p className="wiki-matchups-none">
          {text(
            `Mới có ${hero.games} ván ở giải, chưa đủ để nói.`,
            `Only ${hero.games} tournament games so far, too few to tell.`,
          )}
        </p>
      ) : (
        <>
          <p className="wiki-matchups-when">
            <GamePartsMark parts={phase.parts} />
            {text(...phase.words)}
            <small>{text("Thắng, đã trừ sức đội", "Adjusted win rate")}</small>
          </p>
          <div className="wiki-matchups-chart" aria-hidden="true">
            <svg viewBox={`0 0 100 ${HEIGHT}`} preserveAspectRatio="none">
              <path d={`M0 ${HEIGHT / 2}H100`} data-half="" />
              <path d={`M${parts.map(([win], at) => `${across(at)} ${down(win)}`).join("L")}`} />
            </svg>
            {parts.map(([win], at) => (
              <b
                key={at}
                data-under={win < 50 || undefined}
                data-weak={!phase.parts[at] || undefined}
                style={{ left: `${across(at)}%`, top: down(win) }}
              >
                {rate(win)}
              </b>
            ))}
          </div>
          <ol className="wiki-matchups-spans">
            {GAME_PARTS.map((part, at) => (
              <li key={at}>
                <b>{text(...part.words)}</b>
                <span className="sr-only">{rate(parts[at]![0])}</span>
                <small>{text(...part.minutes)}</small>
                <small>{text(`${parts[at]![1]} ván`, `${parts[at]![1]} games`)}</small>
              </li>
            ))}
          </ol>
          {changed && (
            <p className="wiki-matchups-none">
              {text(`${changed}, mới có ${since} ván từ sau đó.`, `${changed}, only ${since} games since.`)}
            </p>
          )}
        </>
      )}
    </section>
  )
}

/** Heroes teams pick together with this one more often than usual. */
function Partners({ hero, peek }: { hero: MatchupHero; peek: Peek }) {
  const text = useWikiText()
  const { model, heroName } = useMatchupsData()
  const partners = partnersOf(model, hero.code)
  return (
    <section>
      <h3>{text("Hay đi cùng", "Often picked with")}</h3>
      {!partners.length && (
        <p className="wiki-matchups-none">
          {text("Chưa thấy tướng nào được chọn chung nhiều hơn hẳn.", "No hero is picked with it clearly more often.")}
        </p>
      )}
      <ul className="wiki-matchups-partners">
        {partners.map((partner) => (
          <li key={partner.hero}>
            <button type="button" {...peek(heroPiece(partner.hero))}>
              <MatchupFace code={partner.hero} />
              <span>
                <b>{heroName(partner.hero)}</b>
                <small>
                  {text(
                    `${partner.games} lần, thường ${partner.usual}`,
                    `${partner.games} times, usually ${partner.usual}`,
                  )}
                </small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** How a hero is played: its lanes, when in a game it is strong, and with whom. */
export function HeroPlay({ hero, peek }: { hero: MatchupHero; peek: Peek }) {
  return (
    <>
      <PlayedLanes hero={hero} />
      <StrongWhen hero={hero} />
      <Partners hero={hero} peek={peek} />
    </>
  )
}
