import type { CSSProperties } from "react"
import { Link } from "react-router"
import type { DraftKind, Side } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import type { DraftAct } from "../../../lib/draft-shape"
import { gamesText } from "../../../lib/feed-words"
import type { FeedHero } from "../../../lib/game-feed"
import type { StaffTurn } from "../../../lib/hero-page-model"
import { statsHref } from "../../../lib/statistics-routes"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./hero-turn-grid.css"

const KINDS: Record<DraftKind, readonly [string, string]> = { BAN: ["Cấm", "Ban"], PICK: ["Chọn", "Pick"] }
const SIDES: Record<Side, readonly [string, string]> = { BLUE: ["Bên xanh", "Blue side"], RED: ["Bên đỏ", "Red side"] }
const SHORT: Record<Side, readonly [string, string]> = { BLUE: ["Xanh", "Blue"], RED: ["Đỏ", "Red"] }

/**
 * When in a draft a hero is taken, as a grid: a row for each side, a column for each turn in the order of the draft,
 * grouped by act. A cell is as dark as its share of the most taken turn and opens its games; one sentence names the
 * turns the hero is most often banned and picked at.
 */
export function HeroTurnGrid({
  data,
  hero,
  acts,
  staff,
}: {
  data: StatsData
  hero: FeedHero
  acts: DraftAct[]
  staff: StaffTurn[]
}) {
  const { text, languageTag } = useStreamLocale()
  const of = new Map(staff.map((item) => [item.turn.turn, item]))
  const most = Math.max(1, ...staff.map(({ games }) => games))
  // Every turn of a kind counted from the first of the draft, as the casters call them: pick 1 to 10, ban 1 to 8.
  const nth = new Map<number, number>()
  for (const kind of ["BAN", "PICK"] as const)
    acts
      .filter((act) => act.kind === kind)
      .flatMap((act) => act.turns)
      .forEach(({ turn }, index) => nth.set(turn, index + 1))
  const turnName = ({ turn: { turn, kind, side } }: StaffTurn) =>
    text(
      `${KINDS[kind][0]} ${nth.get(turn)}, ${SIDES[side][0].toLowerCase()}`,
      `${KINDS[kind][1]} ${nth.get(turn)}, ${SIDES[side][1].toLowerCase()}`,
    )
  const top = (kind: DraftKind) => staff.filter(({ turn }) => turn.kind === kind).sort((x, y) => y.games - x.games)[0]
  const turnWords = ({ turn: { turn, kind, side } }: StaffTurn) =>
    text(
      `lượt ${KINDS[kind][0].toLowerCase()} ${nth.get(turn)} của ${SIDES[side][0].toLowerCase()}`,
      `${SIDES[side][1].toLowerCase()} ${KINDS[kind][1].toLowerCase()} ${nth.get(turn)}`,
    )
  const said = (["BAN", "PICK"] as const).flatMap((kind) => {
    const best = top(kind)
    if (!best?.games) return []
    const games = gamesText(best.games, text, languageTag)
    return kind === "BAN"
      ? [text(`hay bị cấm nhất ở ${turnWords(best)} (${games})`, `banned most at ${turnWords(best)} (${games})`)]
      : [text(`hay được chọn nhất ở ${turnWords(best)} (${games})`, `picked most at ${turnWords(best)} (${games})`)]
  })
  return (
    <Section id="hero-turns" title={text("Thứ tự cấm chọn", "Draft order")}>
      {said.length > 0 && (
        <p className="tn-turn-grid-said">
          {hero.name} {said.join(", ")}.
        </p>
      )}
      <div className="tn-turn-grid">
        <span className="tn-turn-grid-side" data-side="BLUE">
          {text(...SHORT.BLUE)}
        </span>
        <span className="tn-turn-grid-side" data-side="RED">
          {text(...SHORT.RED)}
        </span>
        {/* On a phone the acts take two rows, each with the sides named. */}
        <span className="tn-turn-grid-side" data-side="BLUE" data-second="" aria-hidden="true">
          {text(...SHORT.BLUE)}
        </span>
        <span className="tn-turn-grid-side" data-side="RED" data-second="" aria-hidden="true">
          {text(...SHORT.RED)}
        </span>
        {acts.map((act) => (
          <div
            key={`${act.kind}${act.nth}`}
            className="tn-turn-grid-act"
            data-kind={act.kind}
            style={{ "--turns": act.turns.length } as CSSProperties}
          >
            <h3>
              {acts.filter((item) => item.kind === act.kind).length > 1
                ? `${text(...KINDS[act.kind])} ${act.nth}`
                : text(...KINDS[act.kind])}
            </h3>
            {act.turns.map(({ turn }, index) => (
              <small key={turn} className="tn-turn-grid-nth" style={{ gridColumn: index + 1 }}>
                {nth.get(turn)}
              </small>
            ))}
            {act.turns.map(({ turn, side }, index) => {
              const at = of.get(turn)
              const games = at?.games ?? 0
              const cell = (
                <span>
                  <b>{games > 0 ? games.toLocaleString(languageTag) : ""}</b>
                </span>
              )
              return (
                <div
                  key={turn}
                  className="tn-turn-grid-cell"
                  data-side={side}
                  data-none={games ? undefined : ""}
                  style={{ "--share": games / most, gridColumn: index + 1 } as CSSProperties}
                >
                  {games > 0 && at ? (
                    <Tip label={turnName(at)} line={gamesText(games, text, languageTag)}>
                      <Link to={statsHref(data.view.id, { question: at.question, scope: data.period?.key })}>
                        {cell}
                      </Link>
                    </Tip>
                  ) : (
                    cell
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </Section>
  )
}
