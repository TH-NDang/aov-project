import { useStreamLocale } from "../../../components/stream-locale"
import { gamesText } from "../../../lib/feed-words"
import type { Question } from "../../../lib/finder-model"
import type { FeedHero } from "../../../lib/game-feed"
import { columnQuestion, type HeroColumn, type SeasonColumn } from "../../../lib/hero-page-model"
import { stageName } from "../../../lib/match-labels"
import { dayMonth } from "../../../lib/match-time"
import { ENOUGH_FOR_SHARE, shareText } from "../../../lib/shares"
import { statsHref } from "../../../lib/statistics-routes"
import { FigureCell, FigureTable, wonTone } from "./figure-table"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./hero-weeks.css"

const stagesName = ({ stages }: SeasonColumn) => stages.map(({ name }) => stageName(name)).join(", ")

/**
 * A hero along the season, a line a week from the latest, its columns as in the list of all heroes: how often it was
 * there, picked and banned, and how its picks ended. Each figure opens the games of that week it counts.
 */
export function HeroWeeks({ data, hero, columns }: { data: StatsData; hero: FeedHero; columns: HeroColumn[] }) {
  const { text, languageTag } = useStreamLocale()
  const number = (value: number) => value.toLocaleString(languageTag)
  const games = (count: number) => gamesText(count, text, languageTag)
  // A share of the week's games, or the count alone where the week had too few.
  const shareOf = (part: number, whole: number) => (whole >= ENOUGH_FOR_SHARE ? shareText(part, whole) : number(part))
  const weeks = columns.map(({ column }) => column).filter(({ week }) => week != null)
  const several = new Set(weeks.map(stagesName)).size > 1
  const bans = columns.some(({ fate }) => fate.shown > 0)
  const nameOf = (column: SeasonColumn) => {
    const stage = stagesName(column)
    if (column.week == null) return stage
    return several
      ? text(`${stage}, tuần ${column.week}`, `${stage}, week ${column.week}`)
      : text(`Tuần ${column.week}`, `Week ${column.week}`)
  }
  return (
    <Section id="hero-weeks" title={text("Qua từng tuần", "Week by week")}>
      <FigureTable
        label={text(`${hero.name} qua từng tuần`, `${hero.name} week by week`)}
        first={text("Tuần", "Week")}
        heads={[
          ...(bans
            ? [
                {
                  key: "presence",
                  name: text("Có mặt", "Presence"),
                  counts: text("Được chọn hoặc bị cấm, trên số ván của tuần", "Picked or banned, of the week's games"),
                },
              ]
            : []),
          {
            key: "picks",
            name: text("Được chọn", "Picked"),
            counts: text("Được chọn, trên số ván của tuần", "Picked, of the week's games"),
          },
          ...(bans
            ? [
                {
                  key: "bans",
                  name: text("Bị cấm", "Banned"),
                  counts: text("Bị cấm, trên số ván của tuần", "Banned, of the week's games"),
                },
              ]
            : []),
          {
            key: "won",
            name: text("Tỷ lệ thắng", "Win rate"),
            counts: text("Thắng, trên số ván được chọn", "Won, of the games picked"),
          },
        ]}
      >
        {/* The latest week first, as the reader asks first how the hero stands now. */}
        {[...columns].reverse().map(({ column, fate }) => {
          const name = nameOf(column)
          const { from, to, scope } = columnQuestion(data.feed, column)
          const days = [...new Set([column.from, column.to])].flatMap((day) => (day ? dayMonth(day, languageTag) : []))
          const opens = (count: number, question: Partial<Question>) =>
            count > 0
              ? statsHref(data.view.id, { question: { ...question, from, to }, scope: scope ?? data.period?.key })
              : null
          const decided = fate.wins + fate.losses
          const record = text(
            `thắng ${number(fate.wins)}, thua ${number(fate.losses)}`,
            `won ${number(fate.wins)}, lost ${number(fate.losses)}`,
          )
          return (
            <tr key={column.key}>
              <th scope="row">
                <span className="tn-weeks-name">
                  <b>{name}</b>
                  <small>
                    {days.length > 0 && <span className="tn-weeks-days">{`${days.join("–")}, `}</span>}
                    <span>{games(fate.games)}</span>
                  </small>
                </span>
              </th>
              {bans && (
                <FigureCell
                  figure={{
                    main: shareOf(fate.seen, fate.shown),
                    under: games(fate.seen),
                    said: text(
                      `${name}: ${hero.name} có mặt ${number(fate.seen)} trong ${number(fate.shown)} ván`,
                      `${name}: ${hero.name} seen in ${number(fate.seen)} of ${number(fate.shown)} games`,
                    ),
                  }}
                />
              )}
              <FigureCell
                figure={{
                  main: shareOf(fate.picks, fate.games),
                  under: games(fate.picks),
                  said: text(
                    `${name}: ${hero.name} được chọn ${number(fate.picks)} trong ${number(fate.games)} ván`,
                    `${name}: ${hero.name} picked in ${number(fate.picks)} of ${number(fate.games)} games`,
                  ),
                  to: opens(fate.picks, { pick: [hero] }),
                }}
              />
              {bans && (
                <FigureCell
                  figure={{
                    main: shareOf(fate.bans, fate.shown),
                    under: games(fate.bans),
                    said: text(
                      `${name}: ${hero.name} bị cấm ${number(fate.bans)} trong ${number(fate.shown)} ván`,
                      `${name}: ${hero.name} banned in ${number(fate.bans)} of ${number(fate.shown)} games`,
                    ),
                    to: opens(fate.bans, { ban: [hero] }),
                  }}
                />
              )}
              <FigureCell
                figure={{
                  main: decided >= ENOUGH_FOR_SHARE ? shareText(fate.wins, decided) : "–",
                  under: decided ? record : undefined,
                  tone: decided >= ENOUGH_FOR_SHARE ? wonTone(fate.wins, fate.losses) : undefined,
                  said: decided ? `${name}: ${record}` : text(`${name}: chưa có kết quả`, `${name}: no result`),
                  to: opens(decided, { pick: [hero] }),
                }}
              />
            </tr>
          )
        })}
      </FigureTable>
    </Section>
  )
}
