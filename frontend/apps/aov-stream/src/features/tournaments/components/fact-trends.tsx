import type { CSSProperties } from "react"
import { Link } from "react-router"
import { useStreamLocale } from "../../../components/stream-locale"
import type { Trend, TrendPeriod, Trends } from "../../../lib/facts-model"
import { gamesText, periodName } from "../../../lib/feed-words"
import { heroesHref } from "../../../lib/heroes-view"
import { shareText } from "../../../lib/shares"
import { statsHref } from "../../../lib/statistics-routes"
import { Tip } from "../../../components/stream-tip"
import { HeroPortrait } from "./hero-portrait"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./fact-trends.css"

/** Heroes listed for each way a share may go. */
export const TRENDS = 4

/** A name that breaks between its words alone: "2–4" stays whole in a narrow column. */
const ranged = (name: string) => name.replaceAll("–", "–\u2060")

/**
 * Heroes seen much more, or much less, from one part of the competition to the next: a column a part, and each hero's
 * shares joined by one line across the columns, the last share bold.
 */
export function FactTrends({ data, trends: { periods, up, down } }: { data: StatsData; trends: Trends }) {
  const { text, languageTag } = useStreamLocale()
  const most = Math.max(...[...up, ...down].flatMap(({ shares }) => shares))
  // Where a share stands on its line, in hundredths of the row from its top: none at the foot, the most near the top.
  const height = (share: number) => 88 - (share / (most || 1)) * 56
  const groups: { title: string; trends: Trend[] }[] = [
    { title: text("Có mặt nhiều hơn lúc đầu", "Seen more than at first"), trends: up.slice(0, TRENDS) },
    { title: text("Có mặt ít hơn lúc đầu", "Seen less than at first"), trends: down.slice(0, TRENDS) },
  ]
  const title = periods.some(({ patch }) => patch)
    ? text("Qua các bản cập nhật", "From update to update")
    : text("Qua các giai đoạn", "From stage to stage")
  const partly = periods.some(({ games, shown }) => shown < games)
  const gamesOf = ({ games, shown }: TrendPeriod) =>
    shown < games ? text(`${shown}/${games} ván`, `${shown}/${games} games`) : gamesText(games, text, languageTag)
  return (
    <Section
      rank="part"
      title={title}
      note={
        partly
          ? text("tỷ lệ ván có mặt, trong các ván có ghi lượt cấm", "share of games seen in, of those that record bans")
          : text("tỷ lệ ván có mặt", "share of games seen in")
      }
    >
      <table className="tn-fact-trends" aria-label={title}>
        <thead>
          <tr>
            <td />
            {periods.map((period) => (
              <th key={period.key} scope="col">
                <Link to={heroesHref(data.view.id, {}, period.key)}>
                  {ranged(periodName(period, text, languageTag))}
                  <span>{gamesOf(period)}</span>
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        {groups
          .filter(({ trends }) => trends.length > 0)
          .map(({ title, trends }) => (
            <tbody key={title}>
              <tr className="tn-fact-trends-way">
                <th scope="rowgroup" colSpan={periods.length + 1}>
                  {title}
                </th>
              </tr>
              {trends.map(({ hero, shares }) => (
                <tr key={hero.key}>
                  <th scope="row">
                    <Link to={statsHref(data.view.id, { hero })}>
                      <HeroPortrait hero={hero} />
                      <span>{hero.name}</span>
                    </Link>
                  </th>
                  <td colSpan={periods.length} className="tn-fact-trends-line">
                    <svg viewBox={`0 0 ${periods.length * 100} 100`} preserveAspectRatio="none" aria-hidden="true">
                      <polyline
                        points={shares.map((share, at) => `${at * 100 + 50},${height(share)}`).join(" ")}
                        vectorEffect="non-scaling-stroke"
                      />
                    </svg>
                    {shares.map((share, at) => {
                      const period = periods[at]!
                      const name = periodName(period, text, languageTag)
                      const seen = share > 0 ? shareText(share, 1) : null
                      return (
                        <span
                          key={period.key}
                          style={
                            { "--at": at, "--periods": periods.length, "--y": height(share) / 100 } as CSSProperties
                          }
                          data-none={seen ? undefined : ""}
                          data-end={at === shares.length - 1 ? "" : undefined}
                        >
                          <span className="sr-only">{name}: </span>
                          <Tip
                            label={name}
                            line={
                              seen
                                ? text(`${hero.name} có mặt ở ${seen} số ván`, `${hero.name} seen in ${seen} of games`)
                                : text(`${hero.name} không có mặt`, `${hero.name} not seen`)
                            }
                          >
                            <b aria-hidden={seen ? undefined : true}>{seen ?? "–"}</b>
                          </Tip>
                          {!seen && <span className="sr-only">{text("không có mặt", "not seen")}</span>}
                          <i aria-hidden="true" />
                        </span>
                      )
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          ))}
      </table>
    </Section>
  )
}
