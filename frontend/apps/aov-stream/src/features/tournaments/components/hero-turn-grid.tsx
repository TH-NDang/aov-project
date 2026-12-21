import type { DraftKind, Side } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import type { DraftAct } from "../../../lib/draft-shape"
import { gamesText } from "../../../lib/feed-words"
import type { FeedHero } from "../../../lib/game-feed"
import type { StaffTurn } from "../../../lib/hero-page-model"
import { ENOUGH_FOR_SHARE, shareText } from "../../../lib/shares"
import { statsHref } from "../../../lib/statistics-routes"
import { FigureCell, FigureTable, wonTone } from "./figure-table"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./hero-turn-grid.css"

const KINDS: Record<DraftKind, readonly [string, string]> = { BAN: ["Cấm", "Ban"], PICK: ["Chọn", "Pick"] }
const SIDES: Record<Side, readonly [string, string]> = { BLUE: ["Bên xanh", "Blue side"], RED: ["Bên đỏ", "Red side"] }

/** A turn of the draft as the casters call it, the side that takes it under it. */
function TurnName({ kind, nth, side }: { kind: DraftKind; nth: number; side: Side }) {
  const { text } = useStreamLocale()
  return (
    <span className="tn-turns-name">
      <i data-side={side} aria-hidden="true" />
      <b>{`${text(...KINDS[kind])} ${nth}`}</b>
      <small>{text(...SIDES[side])}</small>
    </span>
  )
}

/**
 * When in a draft a hero is taken, in two tables in the order of the draft: the turns it was banned at, and the turns
 * it was picked at with how those games ended. Each figure opens its games; one sentence names the turns the hero is
 * most often banned and picked at.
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
  const number = (value: number) => value.toLocaleString(languageTag)
  const played = (count: number) => gamesText(count, text, languageTag)
  // Every turn of a kind counted from the first of the draft, as the casters call them: pick 1 to 10, ban 1 to 8.
  const nth = new Map<number, number>()
  for (const kind of ["BAN", "PICK"] as const)
    acts
      .filter((act) => act.kind === kind)
      .flatMap((act) => act.turns)
      .forEach(({ turn }, index) => nth.set(turn, index + 1))
  const of = (kind: DraftKind) => staff.filter(({ turn }) => turn.kind === kind)
  const total = (kind: DraftKind) => of(kind).reduce((sum, { games }) => sum + games, 0)
  const turnWords = ({ turn: { turn, kind, side } }: StaffTurn) =>
    text(
      `lượt ${KINDS[kind][0].toLowerCase()} ${nth.get(turn)} của ${SIDES[side][0].toLowerCase()}`,
      `${SIDES[side][1].toLowerCase()} ${KINDS[kind][1].toLowerCase()} ${nth.get(turn)}`,
    )
  const said = (["BAN", "PICK"] as const).flatMap((kind) => {
    const [best] = [...of(kind)].sort((x, y) => y.games - x.games)
    if (!best?.games) return []
    const games = played(best.games)
    return kind === "BAN"
      ? [text(`hay bị cấm nhất ở ${turnWords(best)} (${games})`, `banned most at ${turnWords(best)} (${games})`)]
      : [text(`hay được chọn nhất ở ${turnWords(best)} (${games})`, `picked most at ${turnWords(best)} (${games})`)]
  })
  const opens = ({ games, question }: StaffTurn) =>
    games > 0 ? statsHref(data.view.id, { question, scope: data.period?.key }) : null
  /** The share of the hero's bans or picks taken at a turn, over the games it counts. */
  const taken = (item: StaffTurn, whole: number, verb: string) => {
    const where = turnWords(item)
    return {
      main: item.games ? (whole >= ENOUGH_FOR_SHARE ? shareText(item.games, whole) : number(item.games)) : "–",
      under: item.games ? played(item.games) : undefined,
      said: item.games
        ? text(
            `${hero.name} ${verb} ở ${where}: ${number(item.games)} trong ${number(whole)} ván`,
            `${hero.name} at ${where}: ${number(item.games)} of ${number(whole)} games`,
          )
        : text(`${hero.name} chưa ${verb} ở ${where}`, `${hero.name} never taken at ${where}`),
      to: opens(item),
    }
  }
  const record = ({ wins, losses }: StaffTurn) =>
    text(`thắng ${number(wins)}, thua ${number(losses)}`, `won ${number(wins)}, lost ${number(losses)}`)
  const bans = of("BAN")
  const picks = of("PICK")
  return (
    <Section id="hero-turns" title={text("Thứ tự cấm chọn", "Draft order")}>
      {said.length > 0 && (
        <p className="tn-turns-said">
          {hero.name} {said.join(", ")}.
        </p>
      )}
      <div className="tn-turns">
        {bans.length > 0 && (
          <FigureTable
            label={text(`${hero.name} bị cấm theo lượt`, `${hero.name} banned by turn`)}
            first={text("Lượt cấm", "Ban turn")}
            heads={[
              {
                key: "bans",
                name: text("Bị cấm", "Banned"),
                counts: text(
                  `Trên số ván ${hero.name} bị cấm có ghi thứ tự`,
                  `Of the games ${hero.name} was banned in with a known order`,
                ),
              },
            ]}
          >
            {bans.map((item) => (
              <tr key={item.turn.turn}>
                <th scope="row">
                  <TurnName kind="BAN" nth={nth.get(item.turn.turn) ?? 0} side={item.turn.side} />
                </th>
                <FigureCell figure={taken(item, total("BAN"), text("bị cấm", "banned"))} />
              </tr>
            ))}
          </FigureTable>
        )}
        {picks.length > 0 && (
          <FigureTable
            label={text(`${hero.name} được chọn theo lượt`, `${hero.name} picked by turn`)}
            first={text("Lượt chọn", "Pick turn")}
            heads={[
              {
                key: "picks",
                name: text("Được chọn", "Picked"),
                counts: text(
                  `Trên số ván ${hero.name} được chọn có ghi thứ tự`,
                  `Of the games ${hero.name} was picked in with a known order`,
                ),
              },
              {
                key: "wins",
                name: text("Tỷ lệ thắng", "Win rate"),
                counts: text("Thắng, trên số ván được chọn ở lượt này", "Won, of the games picked at this turn"),
              },
            ]}
          >
            {picks.map((item) => {
              const decided = item.wins + item.losses
              return (
                <tr key={item.turn.turn}>
                  <th scope="row">
                    <TurnName kind="PICK" nth={nth.get(item.turn.turn) ?? 0} side={item.turn.side} />
                  </th>
                  <FigureCell figure={taken(item, total("PICK"), text("được chọn", "picked"))} />
                  <FigureCell
                    figure={{
                      main: decided >= ENOUGH_FOR_SHARE ? shareText(item.wins, decided) : "–",
                      under: decided ? record(item) : undefined,
                      tone: decided >= ENOUGH_FOR_SHARE ? wonTone(item.wins, item.losses) : undefined,
                      said: decided
                        ? `${hero.name}, ${turnWords(item)}: ${record(item)}`
                        : text(
                            `${hero.name}, ${turnWords(item)}: chưa có kết quả`,
                            `${hero.name}, ${turnWords(item)}: no result`,
                          ),
                      to: opens(item),
                    }}
                  />
                </tr>
              )
            })}
          </FigureTable>
        )}
      </div>
    </Section>
  )
}
