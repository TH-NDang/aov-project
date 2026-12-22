import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { FoldButton } from "../../../components/fold-button"
import { MvpBadge } from "../../../components/mvp-badge"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { gamesText } from "../../../lib/feed-words"
import { stageName } from "../../../lib/match-labels"
import { matchRound } from "../../../lib/match-schedule"
import { dayMonth } from "../../../lib/match-time"
import type { LaneFoe, SeasonGame } from "../../../lib/player-lines"
import { scoreText } from "../../../lib/score-words"
import { clock } from "../../../lib/tournament-model"
import { useFold } from "../../../lib/use-fold"
import { HeroPortrait } from "./hero-portrait"
import "./season-games.css"

/** The games a list shows before the reader asks for the rest. */
const SHOWN = 5

/** The heroes met in one player's lane, each with the games against it won and lost. */
export function LaneFoes({ foes }: { foes: LaneFoe[] }) {
  const { text, languageTag } = useStreamLocale()
  if (!foes.length) return null
  const number = (value: number) => value.toLocaleString(languageTag)
  return (
    <div className="tn-season-foes">
      <p>{text("Đối thủ cùng đường", "Lane opponents")}</p>
      <ol>
        {foes.map(({ hero, games, wins }) => (
          <li key={hero.key}>
            <Tip
              label={text(
                `Gặp ${hero.name} ${gamesText(games, text, languageTag)}: thắng ${number(wins)}, thua ${number(games - wins)}`,
                `Met ${hero.name} in ${gamesText(games, text, languageTag)}: won ${number(wins)}, lost ${number(games - wins)}`,
              )}
            >
              <span className="tn-season-foe" tabIndex={0}>
                <HeroPortrait hero={hero} />
                <span>
                  <b data-won="" data-none={wins ? undefined : ""}>
                    {number(wins)}
                  </b>
                  –
                  <b data-lost="" data-none={games - wins ? undefined : ""}>
                    {number(games - wins)}
                  </b>
                </span>
              </span>
            </Tip>
          </li>
        ))}
      </ol>
    </div>
  )
}

/**
 * One game of a player on a line that opens it: how it went, the team met unless the list is of that team, the hero
 * played unless the list is of that hero, the hero met in the lane, the round and the game, the kills, deaths and
 * assists where they were read, its length and the MVP.
 */
function GameRow({
  view,
  row,
  hero,
  rival,
  told,
}: {
  view: CompetitionView
  row: SeasonGame
  hero: boolean
  rival: boolean
  /** Whether any line of the list has a score, which every line then keeps the room for. */
  told: boolean
}) {
  const { text, languageTag } = useStreamLocale()
  const { game, pick, foe, won, mvp } = row
  const team = row.rival?.teamId ? view.content.teams[row.rival.teamId] : undefined
  const short = team?.shortName || team?.name || text("Đội", "Team")
  const stage = view.content.plan.stages.find((item) => item.code === game.stage)
  const round = (game.entry && matchRound(game.entry, languageTag)) || (stage ? stageName(stage.name) : null)
  const number = text(`Ván ${game.number}`, `Game ${game.number}`)
  const length = game.seconds ? clock(game.seconds) : null
  const result = won == null ? null : won ? text("Thắng", "Won") : text("Thua", "Lost")
  const { kills, deaths, assists } = pick.stats ?? {}
  const score = kills != null && deaths != null && assists != null ? { kills, deaths, assists } : null
  const said = [
    result,
    text(`gặp ${team?.name ?? short}`, `against ${team?.name ?? short}`),
    text(`với ${pick.hero.name}`, `with ${pick.hero.name}`),
    round,
    number,
    score && scoreText(score, text, languageTag),
    mvp ? "MVP" : null,
  ]
  return (
    <Link
      className="tn-season-game"
      to={`/games/${game.id}`}
      aria-label={said.filter(Boolean).join(", ")}
      data-hero={hero || undefined}
      data-rival={rival || undefined}
      data-told={told || undefined}
    >
      <span className="tn-season-result" data-won={won === true || undefined} data-lost={won === false || undefined}>
        {result ?? "–"}
      </span>
      {rival && (
        <span className="tn-season-rival">
          <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={short} />
          <Tip label={team?.name} cut>
            <span>{short}</span>
          </Tip>
        </span>
      )}
      <span className="tn-season-duel">
        {hero && (
          <Tip label={text(`Chơi ${pick.hero.name}`, `Played ${pick.hero.name}`)}>
            <span>
              <HeroPortrait hero={pick.hero} />
            </span>
          </Tip>
        )}
        {hero && foe && <small>vs</small>}
        {foe && (
          <Tip label={text(`Gặp ${foe.hero.name} cùng đường`, `Met ${foe.hero.name} in the lane`)}>
            <span data-foe="">
              <HeroPortrait hero={foe.hero} />
            </span>
          </Tip>
        )}
      </span>
      <span className="tn-season-where">
        <b>{round ?? number}</b>
        <small>
          {round ? number : null}
          {round && game.day ? ", " : null}
          {game.day ? dayMonth(game.day, languageTag) : null}
        </small>
      </span>
      {told && (
        <span className="tn-season-score">
          {score && (
            <Tip label={scoreText(score, text, languageTag)}>
              <span>{`${score.kills}/${score.deaths}/${score.assists}`}</span>
            </Tip>
          )}
        </span>
      )}
      <span className="tn-season-clock">
        {length && (
          <Tip label={text(`Ván dài ${length}`, `Lasted ${length}`)}>
            <span>
              <StreamIcon name="timer" size={12} />
              {length}
            </span>
          </Tip>
        )}
      </span>
      <span className="tn-season-mvp">{mvp && <MvpBadge label={text("MVP ván", "Game MVP")} compact />}</span>
    </Link>
  )
}

/**
 * Some games of one player, the last played first, a line each; the first five until the reader asks for the rest.
 * `hero` draws the hero they played on each line, `rival` the team they met: a list of one hero or one team leaves its
 * own out.
 */
export function SeasonGames({
  view,
  games,
  name,
  hero = true,
  rival = true,
}: {
  view: CompetitionView
  games: SeasonGame[]
  /** What the list is called, for the page to remember it unfolded. */
  name: string
  hero?: boolean
  rival?: boolean
}) {
  const { text, languageTag } = useStreamLocale()
  const fold = useFold(games, SHOWN, name)
  const told = games.some(({ pick }) => pick.stats?.kills != null)
  return (
    <div className="tn-season-games">
      <ol>
        {fold.rows.map((row) => (
          <li key={row.game.id}>
            <GameRow view={view} row={row} hero={hero} rival={rival} told={told} />
          </li>
        ))}
      </ol>
      <FoldButton
        fold={fold}
        more={text(
          `Thêm ${gamesText(fold.rest, text, languageTag)}`,
          `${gamesText(fold.rest, text, languageTag)} more`,
        )}
      />
    </div>
  )
}
