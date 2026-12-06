import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { MvpBadge } from "../../../components/mvp-badge"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import type { FoundGame } from "../../../lib/finder-model"
import { wonBy, type FeedBan, type FeedGame, type FeedHero, type FeedSide } from "../../../lib/game-feed"
import { askedBans, askedSeat, lineWords, type Asked } from "../../../lib/line-words"
import { matchRound } from "../../../lib/match-schedule"
import { dayMonth } from "../../../lib/match-time"
import { clock, unbroken } from "../../../lib/tournament-model"
import { HeroPortrait } from "./hero-portrait"
import "./game-line.css"

type Slot = "a" | "b"

/** The seats of a side; one whose hero nobody recorded stays blank. */
const SEATS = 5

/**
 * The five picks of one side in lane order, on a faint plate: the side of the map it played is a thin mark on its outer
 * edge, and a thin green edge beside the game says it took the game. The heroes asked about stand out of them, and the
 * hero of the game's MVP wears gold.
 */
function Picks({ game, side, slot, marked }: { game: FeedGame; side: FeedSide; slot: Slot; marked: FeedHero[] }) {
  if (!side.picks.length) return null
  const blank = Math.max(0, SEATS - side.picks.length)
  const won = wonBy(game, side)
  return (
    <span
      className="tn-line-picks"
      data-slot={slot}
      data-side={side.side}
      data-won={won === true || undefined}
      data-lost={won === false || undefined}
    >
      {side.picks.map(({ hero, playerId }) => {
        const mvp = !!playerId && playerId === game.mvpId
        return (
          <span
            key={hero.key}
            title={mvp ? `${hero.name}, MVP` : hero.name}
            data-marked={marked.some(({ key }) => key === hero.key) || undefined}
            data-mvp={mvp || undefined}
          >
            <HeroPortrait hero={hero} />
          </span>
        )
      })}
      {Array.from({ length: blank }, (_, index) => (
        <i key={index} />
      ))}
    </span>
  )
}

/** The bans asked about, at the side that made them. */
function Bans({ bans, slot }: { bans: FeedBan[]; slot: Slot }) {
  if (!bans.length) return null
  return (
    <span
      className="tn-line-bans"
      data-slot={slot}
      data-many={bans.length > 2 ? "more" : bans.length > 1 ? "two" : undefined}
    >
      {bans.map(({ hero }) => (
        <span key={hero.key} title={hero.name}>
          <HeroPortrait hero={hero} banned />
        </span>
      ))}
    </span>
  )
}

function Team({
  view,
  game,
  side,
  slot,
  note,
}: {
  view: CompetitionView
  game: FeedGame
  side: FeedSide | null
  slot: Slot
  /** What the line says of the team beyond its name: who played the hero asked about, or when it banned one. */
  note?: string | null
}) {
  const { text } = useStreamLocale()
  const team = side?.teamId ? view.content.teams[side.teamId] : undefined
  const name = team?.shortName || team?.name || text("Đội", "Team")
  const won = side ? wonBy(game, side) : null
  return (
    <span
      className="tn-line-team"
      data-slot={slot}
      data-won={won === true || undefined}
      data-lost={won === false || undefined}
    >
      <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={name} />
      <span className="tn-line-name">
        <strong title={team?.name}>{unbroken(name)}</strong>
        {note && <small title={note}>{note}</small>}
      </span>
    </span>
  )
}

/** How the game went for side A, in a word after a small mark: above the line for a win, below it for a loss. */
function Result({ won }: { won: boolean | null }) {
  const { text } = useStreamLocale()
  if (won == null) return null
  return (
    <b className="tn-line-result" data-won={won || undefined}>
      <i aria-hidden="true" />
      {won ? text("Thắng", "Won") : text("Thua", "Lost")}
    </b>
  )
}

/**
 * One game of a competition on a line, the side a list is about on the left: when it was played, both teams with their
 * picks, the game with its length and its MVP. Where the list speaks for side A (`sided`), how the game went for it
 * leads the line. The heroes of a question stand out and the line says who played the one asked about; one ban asked
 * about is told under the team that made it, with its turn, and several are drawn at the sides that made them, so the
 * line says why it is here. The whole line opens the game. A line is as wide as the column it stands in: where both
 * teams do not fit side by side, each has a line of its own.
 */
export function GameLine({
  view,
  found,
  asked = {},
  sided = false,
  follows = false,
}: {
  view: CompetitionView
  found: FoundGame
  asked?: Asked
  sided?: boolean
  /** The line above is of the same match, so the round and the day stand there. */
  follows?: boolean
}) {
  const { text, languageTag } = useStreamLocale()
  const { game, a, b } = found
  const { players } = view.content
  const round = game.entry ? matchRound(game.entry, languageTag) : null
  const mvp = game.mvpId ? players[game.mvpId]?.nickname : undefined
  const seat = askedSeat(found, asked)
  // A list about one player names them once; a list about a hero says on each line who played it.
  const player = asked.pick?.length && seat?.playerId ? players[seat.playerId]?.nickname : undefined
  const bans = askedBans(found, asked)
  // Where the line is about one ban, the team that made it says so in words and the face would only repeat the hero.
  const one = bans.a.length + bans.b.length === 1
  const banned = (list: FeedBan[]) => {
    if (!one || !list.length) return null
    const { turn } = list[0]!
    return turn ? text(`cấm ở lượt ${turn}`, `banned at turn ${turn}`) : text("cấm", "banned")
  }
  return (
    <Link className="tn-line" to={`/games/${game.id}`} aria-label={lineWords(view, found, asked, text, languageTag)}>
      <span className="tn-line-cols tn-line-row" data-follows={follows || undefined}>
        <span className="tn-line-when">
          {sided && <Result won={found.won} />}
          {!follows && (
            <span className="tn-line-round">
              {round && <b>{round}</b>}
              {game.day && <span>{dayMonth(game.day, languageTag)}</span>}
            </span>
          )}
        </span>
        <Team
          view={view}
          game={game}
          side={a}
          slot="a"
          note={player ? (seat?.playerId === game.mvpId ? `${player} · MVP` : player) : banned(bans.a)}
        />
        <Picks game={game} side={a} slot="a" marked={[...(asked.pick ?? []), ...(seat ? [seat.hero] : [])]} />
        <span className="tn-line-game">
          {!one && <Bans slot="a" bans={bans.a} />}
          <span className="tn-line-clock">
            <span>{text(`Ván ${game.number}`, `Game ${game.number}`)}</span>
            <b>{game.seconds ? clock(game.seconds) : "–"}</b>
            {mvp && (
              <span className="tn-line-mvp">
                <MvpBadge label={text("MVP ván", "Game MVP")} />
                <span title={mvp}>{mvp}</span>
              </span>
            )}
          </span>
          {!one && <Bans slot="b" bans={bans.b} />}
        </span>
        {b && <Picks game={game} side={b} slot="b" marked={asked.vs ?? []} />}
        <Team view={view} game={game} side={b} slot="b" note={banned(bans.b)} />
      </span>
    </Link>
  )
}
