import type { CSSProperties } from "react"
import type { GameSide, Participant, PlayerStats, PublishedGame } from "@aov/community-contracts"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { EntityPageLink } from "../../../components/go-link"
import { Kda } from "../../../components/score-per-game"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { sideFigures, type SideFigure } from "../../../lib/end-stats"
import { laneName } from "../../../lib/feed-words"
import { scoreText } from "../../../lib/score-words"
import { LANES, referenceName, seriesSides } from "../../../lib/tournament-model"
import { nicknameOf } from "./loadout-names"
import { ReferenceArt } from "./reference-art"
import "./game-numbers.css"

type Say = (vi: string, en: string) => string

const FIGURE_NAMES: Record<SideFigure, readonly [string, string]> = {
  kills: ["Hạ gục", "Kills"],
  gold: ["Vàng", "Gold"],
  towers: ["Trụ", "Towers"],
  dragons: ["Rồng", "Dragons"],
  slayers: ["Tà thần", "Dark Slayers"],
  bosses: ["BOSS", "Bosses"],
}

const known = (value: number | null | undefined): value is number => typeof value === "number"

/** Whether a game has any number read when it ended. */
export const showsNumbers = (game: PublishedGame) =>
  game.content.sides.some((side) => side.stats || side.participants.some((seat) => seat.stats))

/** The seats of a side in the order of the lanes. */
const inLaneOrder = (side: GameSide) =>
  [...side.participants].sort((x, y) => LANES.indexOf(x.lane) - LANES.indexOf(y.lane))

/** Kills, deaths and assists as the end screen writes them, a number nobody read as a dash. */
const kdaText = (stats: PlayerStats | null | undefined) =>
  [stats?.kills, stats?.deaths, stats?.assists].map((value) => (known(value) ? value : "–")).join("/")

/**
 * One figure of both teams: the two numbers at the ends of a bar that each team fills its share of, from its own side.
 * The team that has more says it in bold.
 */
function FigureRow({ figure, a, b, say }: { figure: SideFigure; a: GameSide; b: GameSide; say: Say }) {
  const { languageTag } = useStreamLocale()
  const left = a.stats?.[figure]
  const right = b.stats?.[figure]
  const whole = (left ?? 0) + (right ?? 0)
  const share = whole > 0 && known(left) && known(right) ? left / whole : null
  const number = (value: number | null | undefined) => (known(value) ? value.toLocaleString(languageTag) : "–")
  return (
    <li
      className="tn-numbers-figure"
      data-more={known(left) && known(right) && left !== right ? (left > right ? "a" : "b") : undefined}
    >
      <span data-slot="a">{number(left)}</span>
      <span className="tn-numbers-figure-name">{say(...FIGURE_NAMES[figure])}</span>
      <span data-slot="b">{number(right)}</span>
      <span
        className="tn-numbers-tug"
        aria-hidden="true"
        data-empty={share == null || undefined}
        style={{ "--share": share ?? 0.5 } as CSSProperties}
      >
        <span data-side={a.side} />
        <span data-side={b.side} />
      </span>
    </li>
  )
}

/** A bar as long as a number is against the largest of its kind in the game, with the number beside it. */
function Meter({ value, most, label }: { value: number | null | undefined; most: number; label: string }) {
  const { languageTag } = useStreamLocale()
  if (!known(value))
    return (
      <span className="tn-numbers-meter" data-empty="">
        <span className="sr-only">{label}: </span>–
      </span>
    )
  return (
    <span className="tn-numbers-meter">
      <span className="tn-numbers-meter-bar" aria-hidden="true">
        <span style={{ inlineSize: `${most ? Math.max(2, (value / most) * 100) : 0}%` }} />
      </span>
      <span>
        <span className="sr-only">{label}: </span>
        {value.toLocaleString(languageTag)}
      </span>
    </span>
  )
}

function PlayerRow({
  game,
  side,
  seat,
  most,
}: {
  game: PublishedGame
  side: GameSide
  seat: Participant
  most: { dealt: number; taken: number }
}) {
  const { text, languageTag } = useStreamLocale()
  const nickname = nicknameOf(game, seat)
  const hero = referenceName(game.catalog, "heroes", seat.hero, text("Chưa rõ tướng", "Hero not known"))
  const { stats } = seat
  const { kills, deaths, assists } = stats ?? {}
  const scored = known(kills) && known(deaths) && known(assists) ? { scored: 1, kills, deaths, assists } : null
  return (
    <li className="tn-numbers-player" data-side={side.side}>
      <ReferenceArt catalog={game.catalog} kind="heroes" selection={seat.hero} className="tn-numbers-hero" />
      <span className="tn-numbers-who">
        <strong>
          {nickname && seat.playerId ? (
            <EntityPageLink kind="PLAYER" id={seat.playerId} name={nickname} />
          ) : (
            (nickname ?? text("Chưa rõ tuyển thủ", "Player not known"))
          )}
        </strong>
        <small>
          <HeroLaneIcon lane={seat.lane} size={12} label={laneName(seat.lane, text)} />
          {hero}
        </small>
      </span>
      <span className="tn-numbers-kda">
        <Tip
          label={
            scored ? scoreText(scored, text, languageTag) : text("Hạ gục / Chết / Hỗ trợ", "Kills / Deaths / Assists")
          }
        >
          <strong>{kdaText(stats)}</strong>
        </Tip>
        {scored && (
          <small>
            <Kda numbers={scored} named />
          </small>
        )}
      </span>
      <Meter value={stats?.damageDealt} most={most.dealt} label={text("Sát thương gây ra", "Damage dealt")} />
      <Meter value={stats?.damageTaken} most={most.taken} label={text("Sát thương nhận vào", "Damage taken")} />
    </li>
  )
}

/**
 * The numbers the end screen of a game showed, where they were read: the teams set against each other figure by
 * figure, then every player with kills, deaths and assists and bars of the damage dealt and taken, as long as the
 * largest of the game. Nothing shows while no number was read.
 */
export function GameNumbers({ game, numbered = false }: { game: PublishedGame; numbered?: boolean }) {
  const { text } = useStreamLocale()
  const [a, b] = seriesSides(game)
  if (!a || !b || !showsNumbers(game)) return null
  const figures = sideFigures(a.stats, b.stats)
  const seats = [...a.participants, ...b.participants]
  const most = {
    dealt: Math.max(0, ...seats.map((seat) => seat.stats?.damageDealt ?? 0)),
    taken: Math.max(0, ...seats.map((seat) => seat.stats?.damageTaken ?? 0)),
  }
  const name = (side: GameSide) => {
    const team = game.teams[side.teamId]
    return (
      team?.shortName ||
      team?.name ||
      (side.side === "BLUE" ? text("Bên xanh", "Blue side") : text("Bên đỏ", "Red side"))
    )
  }
  const players = seats.some((seat) => seat.stats)
  return (
    <section className="tn-block" aria-labelledby="game-numbers">
      <div className="tn-heading">
        <h2 id="game-numbers">
          {numbered
            ? text(`Số liệu cuối ván ${game.content.number}`, `End of game ${game.content.number} numbers`)
            : text("Số liệu cuối ván", "End of game numbers")}
          <small>{text("theo bảng cuối trận", "as the end screen showed them")}</small>
        </h2>
      </div>
      <div className="tn-numbers">
        {figures.length > 0 && (
          <div className="tn-numbers-teams">
            <p className="tn-numbers-names">
              {[a, b].map((side, index) => {
                const team = game.teams[side.teamId]
                return (
                  <span key={side.side} data-slot={index ? "b" : "a"} data-side={side.side}>
                    <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={name(side)} />
                    <strong>{name(side)}</strong>
                  </span>
                )
              })}
            </p>
            <ul className="tn-numbers-figures">
              {figures.map((figure) => (
                <FigureRow key={figure} figure={figure} a={a} b={b} say={text} />
              ))}
            </ul>
          </div>
        )}
        {players &&
          [a, b].map((side) => (
            <div key={side.side} className="tn-numbers-side" data-side={side.side}>
              <p className="tn-numbers-legend">
                <strong>{name(side)}</strong>
                <span>{text("Gây ra", "Dealt")}</span>
                <span>{text("Nhận vào", "Taken")}</span>
              </p>
              <ol className="tn-numbers-players" aria-label={name(side)}>
                {inLaneOrder(side).map((seat) => (
                  <PlayerRow key={seat.lane} game={game} side={side} seat={seat} most={most} />
                ))}
              </ol>
            </div>
          ))}
      </div>
    </section>
  )
}
