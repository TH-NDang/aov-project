import { Link } from "react-router"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { currentRun, type SeasonGame } from "../../../lib/player-lines"
import { HeroPortrait } from "./hero-portrait"
import "./player-form.css"

/** Games of the strip: the last ten. */
const FORM = 10
/** Fewer games than this make no form to speak of. */
const LEAST = 3

/**
 * A player's last games as a strip, the oldest first and the last played at the end: the hero they played on a plate
 * of the result, a gold dot for an MVP, each opening its game. Then the run they are on, from two games in a row.
 */
export function PlayerForm({ games }: { games: SeasonGame[] }) {
  const { text, languageTag } = useStreamLocale()
  const last = games.slice(0, FORM).reverse()
  if (last.length < LEAST) return null
  const run = currentRun(games)
  const told = run?.games.toLocaleString(languageTag)
  return (
    <div className="tn-recent">
      <span className="tn-recent-label">{text(`${last.length} ván gần nhất`, `Last ${last.length} games`)}</span>
      <ol>
        {last.map(({ game, won, mvp, rival, pick }) => {
          const team = rival?.teamId ? game.entry?.competition.content.teams[rival.teamId] : undefined
          const versus = team?.shortName || team?.name || text("đội chưa rõ", "an unknown team")
          return (
            <li key={game.id}>
              <Tip
                label={
                  won == null
                    ? text("Chưa rõ kết quả", "Result unknown")
                    : won
                      ? text("Thắng", "Won")
                      : text("Thua", "Lost")
                }
                line={text(
                  `gặp ${versus}, chơi ${pick.hero.name}${mvp ? ", MVP" : ""}`,
                  `against ${versus}, with ${pick.hero.name}${mvp ? ", MVP" : ""}`,
                )}
              >
                <Link
                  to={`/games/${game.id}`}
                  className="tn-recent-game"
                  data-won={won === true || undefined}
                  data-lost={won === false || undefined}
                >
                  <span className="tn-recent-face">
                    <HeroPortrait hero={pick.hero} />
                  </span>
                  {mvp && <i aria-hidden="true" />}
                </Link>
              </Tip>
            </li>
          )
        })}
      </ol>
      {run && run.games >= 2 && (
        <span className="tn-recent-run" data-won={run.won || undefined} data-lost={!run.won || undefined}>
          {run.won
            ? text(`Thắng ${told} ván liền`, `Won ${told} in a row`)
            : text(`Thua ${told} ván liền`, `Lost ${told} in a row`)}
        </span>
      )}
    </div>
  )
}
