import type { GameForecast, HeroPush, PublishedGame } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { draftLean, pushPoints } from "../../../lib/forecast-model"
import { orderedParticipants, seriesSides } from "../../../lib/tournament-model"
import { ChanceBar, type Teams } from "./forecast-bar"
import { ReferenceArt, ReferencePeek } from "./reference-art"
import "./forecast-draft.css"

const signed = (points: number) => (points > 0 ? `+${points}` : points < 0 ? `−${-points}` : "0")

/** The five heroes of a team in lane order, each with what it gives its team in this game. */
function Heroes({ game, slot, pushes, team }: { game: PublishedGame; slot: 0 | 1; pushes: HeroPush[]; team: string }) {
  const { text } = useStreamLocale()
  const side = seriesSides(game)[slot]
  if (!side) return null
  return (
    <ul
      className="tn-swing-heroes"
      data-slot={slot ? "b" : "a"}
      aria-label={text(`Tướng của ${team}`, `${team}'s heroes`)}
    >
      {orderedParticipants(side.participants).map((seat) => {
        const points = pushPoints(pushes, seat.hero?.id)
        return (
          <li key={seat.lane} data-push={points ? (points > 0 ? "up" : "down") : undefined}>
            <ReferencePeek
              catalog={game.catalog}
              kind="heroes"
              selection={seat.hero}
              extra={
                points == null
                  ? undefined
                  : text(
                      `Thêm cho ${team} ${signed(points)} điểm %`,
                      `Gives ${team} ${signed(points)} points of a hundred`,
                    )
              }
            >
              <span tabIndex={0}>
                <ReferenceArt catalog={game.catalog} kind="heroes" selection={seat.hero} told />
                <b>{points == null ? "–" : signed(points)}</b>
              </span>
            </ReferencePeek>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * The game an open match is in, or waits for: the chance to win it, before the draft and once the heroes are known, with
 * what the draft changed and what each hero has to do with it.
 */
export function ForecastDraft({ teams, game, played }: { teams: Teams; game: GameForecast; played?: PublishedGame }) {
  const { text } = useStreamLocale()
  const lean = draftLean(game)
  const drafted = game.drafted != null
  return (
    <div className="tn-swing">
      <div className="tn-swing-head">
        <h3>{text(`Ván ${game.number}`, `Game ${game.number}`)}</h3>
        <p>
          {!drafted
            ? text("Trước cấm chọn", "Before the draft")
            : lean
              ? text(
                  `Cấm chọn giúp ${teams[lean.side === "a" ? 0 : 1].name} thêm ${lean.points}%`,
                  `The draft gives ${teams[lean.side === "a" ? 0 : 1].name} ${lean.points}% more`,
                )
              : text("Cấm chọn không đổi thế trận", "The draft changes nothing")}
        </p>
      </div>
      <ChanceBar teams={teams} chance={game.drafted ?? game.chance} before={drafted ? game.chance : undefined} />
      {drafted && played && (
        <div className="tn-swing-sides">
          <Heroes game={played} slot={0} pushes={game.heroesA} team={teams[0].name} />
          <Heroes game={played} slot={1} pushes={game.heroesB} team={teams[1].name} />
        </div>
      )}
    </div>
  )
}
