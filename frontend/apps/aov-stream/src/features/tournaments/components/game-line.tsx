import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { BanSign } from "@aov/ui/components/draft-marks"
import { MvpBadge } from "../../../components/mvp-badge"
import { StreamImage } from "../../../components/stream-image"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import type { FoundGame } from "../../../lib/finder-model"
import { wonBy, type FeedBan, type FeedGame, type FeedHero, type FeedSide } from "../../../lib/game-feed"
import { askedBans, askedSeat, lineWords, type Asked } from "../../../lib/line-words"
import { matchRound } from "../../../lib/match-schedule"
import { dayMonth } from "../../../lib/match-time"
import { clock, unbroken } from "../../../lib/tournament-model"
import { HeroPortrait } from "./hero-portrait"
import { ResultMark } from "./result-mark"
import { Tip } from "../../../components/stream-tip"
import "./game-line.css"

type Slot = "a" | "b"

/** The seats of a side; one whose hero nobody recorded stays blank. */
const SEATS = 5

/**
 * The five picks of one side in lane order, on a faint plate. The heroes asked about stand out of them, and the hero of
 * the game's MVP wears its plate. Who won is told by the team, not here.
 */
function Picks({ game, side, slot, marked }: { game: FeedGame; side: FeedSide; slot: Slot; marked: FeedHero[] }) {
  const { text } = useStreamLocale()
  if (!side.picks.length) return null
  const blank = Math.max(0, SEATS - side.picks.length)
  return (
    <span className="tn-line-picks" data-slot={slot}>
      {side.picks.map(({ hero, playerId }) => {
        const mvp = !!playerId && playerId === game.mvpId
        return (
          <Tip key={hero.key} label={mvp ? `${hero.name}, MVP` : hero.name}>
            <span data-marked={marked.some(({ key }) => key === hero.key) || undefined}>
              <HeroPortrait hero={hero} />
              {mvp && <MvpBadge className="tn-line-mvp" label={text("MVP ván", "Game MVP")} compact inside />}
            </span>
          </Tip>
        )
      })}
      {Array.from({ length: blank }, (_, index) => (
        <i key={index} />
      ))}
    </span>
  )
}

/** The bans asked about, at the side that made them, behind one "no" sign. */
function Bans({ bans, slot }: { bans: FeedBan[]; slot: Slot }) {
  if (!bans.length) return null
  return (
    <span
      className="tn-line-bans"
      data-slot={slot}
      data-many={bans.length > 2 ? "more" : bans.length > 1 ? "two" : undefined}
    >
      <BanSign className="tn-line-ban-sign" />
      {bans.map(({ hero }) => (
        <Tip key={hero.key} label={hero.name} cut>
          <span>
            <HeroPortrait hero={hero} banned />
          </span>
        </Tip>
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
        <span>
          <Tip label={team?.name} cut>
            <strong>{unbroken(name)}</strong>
          </Tip>
          {won != null && <ResultMark won={won} className="tn-line-result" inside />}
        </span>
        {note && (
          <Tip label={note}>
            <small>{note}</small>
          </Tip>
        )}
      </span>
    </span>
  )
}

/**
 * One game of a competition on a line, the side a list is about on the left: when it was played, both teams with their
 * picks, the game with its length. Beside each name VICTORY or DEFEAT says how the team came out, and the loser steps
 * back; nothing else on the line tells the result. The heroes of a question stand out and the line says who played the one
 * asked about; one ban asked
 * about is told under the team that made it, with its turn, and several are drawn at the sides that made them, so the
 * line says why it is here. The whole line opens the game. A line is as wide as the column it stands in: where both
 * teams do not fit side by side, each has a line of its own.
 */
export function GameLine({
  view,
  found,
  asked = {},
  follows = false,
}: {
  view: CompetitionView
  found: FoundGame
  asked?: Asked
  /** The line above is of the same match, so the round and the day stand there. */
  follows?: boolean
}) {
  const { text, languageTag } = useStreamLocale()
  const { game, a, b } = found
  const { players } = view.content
  const round = game.entry ? matchRound(game.entry, languageTag) : null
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
          {!follows && (
            <span className="tn-line-round">
              {round && <b>{round}</b>}
              {game.day && <span>{dayMonth(game.day, languageTag)}</span>}
            </span>
          )}
        </span>
        <Team view={view} game={game} side={a} slot="a" note={player ?? banned(bans.a)} />
        <Picks game={game} side={a} slot="a" marked={[...(asked.pick ?? []), ...(seat ? [seat.hero] : [])]} />
        <span className="tn-line-game">
          {!one && <Bans slot="a" bans={bans.a} />}
          <span className="tn-line-clock">
            <span>{text(`Ván ${game.number}`, `Game ${game.number}`)}</span>
            <b>
              {game.seconds && <StreamIcon name="timer" size={13} />}
              {game.seconds ? clock(game.seconds) : "–"}
            </b>
          </span>
          {!one && <Bans slot="b" bans={bans.b} />}
        </span>
        {b && <Picks game={game} side={b} slot="b" marked={asked.vs ?? []} />}
        <Team view={view} game={game} side={b} slot="b" note={banned(bans.b)} />
      </span>
    </Link>
  )
}
