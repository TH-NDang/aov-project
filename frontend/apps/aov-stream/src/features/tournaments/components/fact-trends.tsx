import { Link } from "react-router"
import { useStreamLocale } from "../../../components/stream-locale"
import type { Trend, TrendPeriod, Trends } from "../../../lib/facts-model"
import { gamesText, periodName } from "../../../lib/feed-words"
import { heroesHref } from "../../../lib/heroes-view"
import { dayMonth } from "../../../lib/match-time"
import { shareText } from "../../../lib/shares"
import { statsHref } from "../../../lib/statistics-routes"
import { Tip } from "../../../components/stream-tip"
import { HeroPortrait } from "./hero-portrait"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import { STATS_PLACES } from "./stats-summary"
import "./fact-trends.css"

/** Heroes listed for each way a share may go. */
export const TRENDS = 4

/** A name that breaks between its words alone: "2–4" stays whole in a narrow column. */
const ranged = (name: string) => name.replaceAll("–", "–\u2060")

/** The patch a part was played on, in words for its tip: its name and the day it came out. */
function patchWords(period: TrendPeriod, text: (vi: string, en: string) => string, languageTag: string) {
  const patch = period.patch ?? (period.stage.patches?.length === 1 ? period.stage.patches[0]! : null)
  if (!patch) return null
  const day = patch.releasedOn ? dayMonth(patch.releasedOn, languageTag) : null
  const name = patch.name || patch.label
  if (!name) return null
  return day ? text(`Bản ${name}, ra ngày ${day}`, `Patch ${name}, out ${day}`) : text(`Bản ${name}`, `Patch ${name}`)
}

/**
 * Heroes seen much more, or much less, from one part of the competition to the next: a column a part, named with its
 * games and, pointed at, the patch it was played on; each hero on a line of its shares, the last one bold.
 */
export function FactTrends({ data, trends: { periods, up, down } }: { data: StatsData; trends: Trends }) {
  const { text, languageTag } = useStreamLocale()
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
      id={STATS_PLACES.patches}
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
            {periods.map((period) => {
              const name = periodName(period, text, languageTag)
              return (
                <th key={period.key} scope="col">
                  <Tip label={name} line={patchWords(period, text, languageTag) ?? gamesOf(period)}>
                    <Link to={heroesHref(data.view.id, {}, period.key)}>
                      {ranged(name)}
                      <span>{gamesOf(period)}</span>
                    </Link>
                  </Tip>
                </th>
              )
            })}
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
                  {shares.map((share, at) => {
                    const period = periods[at]!
                    const seen = share > 0 ? shareText(share, 1) : null
                    return (
                      <td
                        key={period.key}
                        data-none={seen ? undefined : ""}
                        data-end={at === shares.length - 1 || undefined}
                      >
                        <Tip
                          label={periodName(period, text, languageTag)}
                          line={
                            seen
                              ? text(`${hero.name} có mặt ở ${seen} số ván`, `${hero.name} seen in ${seen} of games`)
                              : text(`${hero.name} không có mặt ván nào`, `${hero.name} not seen in any game`)
                          }
                        >
                          <b>{seen ?? "0%"}</b>
                        </Tip>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          ))}
      </table>
    </Section>
  )
}
