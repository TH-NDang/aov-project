import { useLayoutEffect, useMemo, useRef, type CSSProperties } from "react"
import type { CompetitionView } from "@aov/community-contracts"
import { Crest } from "../../../components/crest"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { circuitHistory, winnerKey, type HistoryGroup, type RowSeason } from "../../../lib/circuit-rows"
import { useSlideEnds } from "../../../lib/use-slide-ends"
import { CircuitName } from "./circuit-name"
import { CircuitSeason } from "./circuit-season"
import "./circuit-history.css"

/** Teams to choose from, as many as one line of a computer holds beside the arrows. */
const TEAMS = 8

/**
 * Every circuit over every year it was played, in one table: the champion of each season under its year; circuits long
 * over stand under it with the seasons they had. A team chosen over it keeps its titles lit and steps the rest back. A
 * computer holds about ten years; the ones before slide in past the names, by a swipe or by the arrows a mouse gets.
 */
export function CircuitHistory({
  items,
  team,
  onTeam,
}: {
  items: CompetitionView[]
  /** The key of the chosen team, or an empty text. */
  team: string
  onTeam: (team: string) => void
}) {
  const { text } = useStreamLocale()
  const { years, groups, titles } = useMemo(() => circuitHistory(items), [items])
  // The table holds the circuits still played; one long over would leave the latest years of its line empty.
  const played = groups.filter(({ kind }) => kind !== "past")
  const past = groups.filter(({ kind }) => kind === "past")
  const teams = titles.slice(0, TEAMS)
  const chosen = teams.some(({ key }) => key === team) ? team : null
  const named: Record<HistoryGroup["kind"], string> = {
    international: text("Quốc tế", "International"),
    regional: text("Khu vực", "Regional"),
    other: text("Giải khác", "Others"),
    past: text("Trước đây", "Earlier"),
  }
  // The newest year the chosen team won something in, which slides into view when it is out of it.
  const won = chosen
    ? years.findIndex((_, at) =>
        played.some(({ rows }) =>
          rows.some((row) => row.years[at]!.some(({ winner }) => winner && winnerKey(winner) === chosen)),
        ),
      )
    : -1
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const [names, ...heads] =
      box.current?.querySelectorAll<HTMLElement>("tbody:first-of-type tr:first-child > th") ?? []
    const head = heads[won]
    if (!box.current || !names || !head) return
    const from = box.current.scrollLeft + names.offsetWidth
    const to = box.current.scrollLeft + box.current.clientWidth
    if (head.offsetLeft < from || head.offsetLeft + head.offsetWidth > to)
      box.current.scrollLeft = head.offsetLeft - names.offsetWidth
  }, [won])
  const ends = useSlideEnds(box)
  const seasonOf = (season: RowSeason, year: number, holder: string | null, dated?: boolean) => (
    <CircuitSeason
      key={season.view.id}
      season={season}
      year={year}
      holder={season.view.id === holder}
      dim={!!chosen && !(season.winner && winnerKey(season.winner) === chosen)}
      dated={dated}
      small
    />
  )
  const slide = (way: 1 | -1) => box.current?.scrollBy({ left: way * box.current.clientWidth * 0.6 })
  return (
    <div className="tn-history" style={{ "--years": years.length } as CSSProperties}>
      {teams.length > 1 && (
        <div className="tn-history-tools">
          <span id="history-teams">{text("Vô địch nhiều nhất", "Most titles")}</span>
          <div className="hub-pills" role="group" aria-labelledby="history-teams" data-padded="">
            {teams.map(({ key, team: { name, shortName, ...logo }, count }) => (
              <button
                key={key}
                type="button"
                className="tn-history-team"
                aria-pressed={key === chosen}
                aria-label={text(`${name}, ${count} lần vô địch`, `${name}, ${count} titles`)}
                onClick={() => onTeam(key === chosen ? "" : key)}
              >
                {(logo.logoUrl || logo.logoDarkUrl) && <Crest team={{ name, shortName, ...logo }} />}
                {shortName || name}
                <small>{count}</small>
              </button>
            ))}
          </div>
          {(ends.start || ends.end) && (
            <div className="tn-history-way">
              <button
                type="button"
                disabled={!ends.start}
                aria-label={text("Các năm gần đây hơn", "Later years")}
                onClick={() => slide(-1)}
              >
                <StreamIcon name="chevronLeft" size={16} />
              </button>
              <button
                type="button"
                disabled={!ends.end}
                aria-label={text("Các năm trước đó", "Earlier years")}
                onClick={() => slide(1)}
              >
                <StreamIcon name="chevronRight" size={16} />
              </button>
            </div>
          )}
        </div>
      )}
      <div
        ref={box}
        className="tn-history-years"
        data-more={ends.end || undefined}
        role="region"
        aria-label={text("Các năm", "Years")}
        tabIndex={0}
      >
        <table>
          {played.map(({ kind, rows }) => (
            <tbody key={kind}>
              <tr>
                <th scope="rowgroup">{named[kind]}</th>
                {years.map((year) => (
                  <th key={year} scope="col">
                    {year}
                  </th>
                ))}
              </tr>
              {rows.map((row) => (
                <tr key={row.key}>
                  <th scope="row">
                    <CircuitName view={row.view} className="tn-history-name" region={row.region} />
                  </th>
                  {years.map((year, at) => (
                    <td key={year}>
                      <ol>{row.years[at]!.map((season) => seasonOf(season, year, row.holder))}</ol>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      {past.map(({ kind, rows }) => (
        <section key={kind} className="tn-history-past" aria-labelledby="history-past">
          <h2 id="history-past">{named[kind]}</h2>
          {rows.map((row) => (
            <div key={row.key}>
              <CircuitName view={row.view} className="tn-history-name" region={row.region} />
              <ol>
                {years.flatMap((year, at) => row.years[at]!.map((season) => seasonOf(season, year, row.holder, true)))}
              </ol>
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}
