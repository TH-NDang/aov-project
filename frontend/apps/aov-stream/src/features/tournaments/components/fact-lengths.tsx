import { useEffect, useRef, useState, type CSSProperties } from "react"
import { Link, useNavigate } from "react-router"
import { StreamImage } from "../../../components/stream-image"
import { TeamName } from "../../../components/team-name"
import { useStreamLocale } from "../../../components/stream-locale"
import { capital } from "../../../lib/capital"
import { lengthColumns } from "../../../lib/facts-model"
import { gamesText } from "../../../lib/feed-words"
import { findGames, NOTHING_ASKED } from "../../../lib/finder-model"
import { lengthCounts, LENGTHS } from "../../../lib/found-model"
import { averageSeconds, type FeedGame } from "../../../lib/game-feed"
import { lengthExtremes, minuteTicks } from "../../../lib/highlights"
import { matchRound } from "../../../lib/match-schedule"
import { dayMonth } from "../../../lib/match-time"
import { lengthWords, namesOf } from "../../../lib/question-words"
import { statsHref } from "../../../lib/statistics-routes"
import { clock } from "../../../lib/tournament-model"
import { FactRow } from "./fact-row"
import { FactTeams, gameTeams, teamsSaid } from "./fact-teams"
import { FactWords } from "./fact-words"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import { STATS_PLACES } from "./stats-summary"
import "./fact-lengths.css"

/** The games whose length is known that a chart of them needs. */
const ENOUGH = 12

/** Which of the four lengths a reader asks about a minute falls in, counted from the shortest. */
const bandOf = (minute: number) =>
  Math.max(
    0,
    LENGTHS.findIndex(({ min, max }) => minute >= (min ?? 0) && minute <= (max ?? Infinity)),
  )

/**
 * How long the games lasted: a column a minute over four tinted zones, one for each length a reader asks about, with a
 * mark where the average stands; under it the games of each length beside a square of its zone's colour, and the
 * shortest and the longest games by name, their clocks in the colour of their length.
 */
export function FactLengths({ data }: { data: StatsData }) {
  const { text, languageTag } = useStreamLocale()
  const { games } = data.feed
  const timed = games.filter((game) => game.seconds)
  const average = averageSeconds(games)
  const { short, long } = lengthExtremes(games)
  if (!average) return null
  const known =
    timed.length < games.length
      ? text(
          `, ${timed.length.toLocaleString(languageTag)} trong ${gamesText(games.length, text, languageTag)} có ghi thời lượng`,
          `, ${timed.length.toLocaleString(languageTag)} of ${gamesText(games.length, text, languageTag)} with a length`,
        )
      : ""
  return (
    <Section id={STATS_PLACES.lengths} title={text("Ván nhanh, ván dài", "Short games, long games")} rank="part">
      <div className="tn-fact-lengths">
        {timed.length >= ENOUGH ? (
          <>
            {timed.length < games.length && (
              <p>
                {text(
                  `${timed.length.toLocaleString(languageTag)} trong ${gamesText(games.length, text, languageTag)} có ghi thời lượng`,
                  `${timed.length.toLocaleString(languageTag)} of ${gamesText(games.length, text, languageTag)} with a length`,
                )}
              </p>
            )}
            <Minutes data={data} average={average} />
          </>
        ) : (
          <p>
            <FactWords
              words={text(`Trung bình *${clock(average)}*${known}`, `*${clock(average)}* on average${known}`)}
            />
          </p>
        )}
        <Lengths data={data} />
        <div className="tn-fact-extremes">
          <Extremes
            data={data}
            title={long.length ? text("Nhanh nhất", "Shortest") : text("Từ nhanh đến dài", "From short to long")}
            games={short}
          />
          {long.length > 0 && <Extremes data={data} title={text("Dài nhất", "Longest")} games={long} />}
        </div>
      </div>
    </Section>
  )
}

/** The games a column's card lists; the rest are a link away. */
const LISTED = 5

/**
 * A column for every minute over the zones of the four lengths, each column in its zone's colour, and a dashed mark
 * where the average stands with the average over it. Pointed at, a column lights and a card under the chart lists its
 * games, each opening the game, and a click opens them all in the finder. On a phone a finger held on the chart and
 * slid across it does the same, and the card stays when the finger lifts, until a touch elsewhere. The lengths under
 * the chart do for a keyboard and a screen reader.
 */
function Minutes({ data, average }: { data: StatsData; average: number }) {
  const { text } = useStreamLocale()
  const navigate = useNavigate()
  const columns = lengthColumns(data.feed.games)
  const most = Math.max(1, ...columns.map(({ games }) => games.length))
  const ticks = minuteTicks(columns)
  const first = columns[0]!.minute
  const last = columns.at(-1)!.minute
  const zones = LENGTHS.map(({ key, min, max }, band) => ({
    key,
    band,
    from: Math.max(first, min ?? first),
    to: Math.min(last, max ?? last),
  })).filter(({ from, to }) => from <= to)
  // Where the average stands across the columns, a minute filling its column from its left edge.
  const at = (average / 60 - first) / columns.length
  const [picked, setPicked] = useState<number | null>(null)
  const room = useRef<HTMLDivElement>(null)
  const chart = useRef<HTMLDivElement>(null)
  const leaving = useRef(0)
  const mouse = useRef(true)
  const finder = (minute: number) =>
    statsHref(data.view.id, { question: { min: minute, max: minute }, scope: data.period?.key })
  const columnAt = (x: number) => {
    const box = chart.current!.getBoundingClientRect()
    return Math.min(columns.length - 1, Math.max(0, Math.floor(((x - box.left) / box.width) * columns.length)))
  }
  const stay = () => window.clearTimeout(leaving.current)
  useEffect(() => {
    if (picked == null) return
    const away = (event: PointerEvent) => {
      if (!room.current?.contains(event.target as Node)) setPicked(null)
    }
    const key = (event: KeyboardEvent) => event.key === "Escape" && setPicked(null)
    document.addEventListener("pointerdown", away)
    document.addEventListener("keydown", key)
    return () => {
      document.removeEventListener("pointerdown", away)
      document.removeEventListener("keydown", key)
    }
  }, [picked])
  useEffect(() => () => window.clearTimeout(leaving.current), [])
  const column = picked == null ? null : columns[picked]!
  return (
    <div
      ref={room}
      className="tn-fact-chart"
      onPointerEnter={stay}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") leaving.current = window.setTimeout(() => setPicked(null), 220)
      }}
    >
      <div
        ref={chart}
        className="tn-fact-minutes"
        data-picking={picked != null || undefined}
        style={{ "--columns": columns.length, "--average": at } as CSSProperties}
        aria-hidden="true"
        onPointerDown={(event) => {
          mouse.current = event.pointerType === "mouse"
          if (mouse.current) return
          stay()
          setPicked(columnAt(event.clientX))
        }}
        onPointerMove={(event) => {
          if (event.pointerType === "mouse") stay()
          // A finger moves the card only while it is held on the chart; a pointer, wherever it goes over it.
          if (event.pointerType === "mouse" || event.buttons) setPicked(columnAt(event.clientX))
        }}
        onPointerCancel={() => setPicked(null)}
        onClick={() => {
          if (mouse.current && column?.games.length) void navigate(finder(column.minute))
        }}
      >
        {zones.map(({ key, band, from, to }) => (
          <i
            key={key}
            className="tn-fact-zone"
            data-band={band}
            style={{ "--from": from - first + 1, "--to": to - first + 2 } as CSSProperties}
          />
        ))}
        {columns.map(({ minute, games }, index) =>
          games.length ? (
            <span
              key={minute}
              className="tn-fact-column"
              style={{ "--share": games.length / most, "--column": minute - first + 1 } as CSSProperties}
              data-band={bandOf(minute)}
              data-picked={index === picked || undefined}
            >
              <i />
            </span>
          ) : null,
        )}
        <span className="tn-fact-average">
          <b>{text(`Trung bình ${clock(average)}`, `Average ${clock(average)}`)}</b>
        </span>
        {ticks.map((minute, index) => (
          <span
            key={minute}
            className="tn-fact-tick"
            data-end={minute === first ? "first" : minute === last ? "last" : undefined}
            style={{ "--column": minute - first + 1 } as CSSProperties}
          >
            {index === 0 ? text(`${minute} phút`, `${minute} min`) : minute}
          </span>
        ))}
      </div>
      {column && picked != null && (
        <MinuteCard
          data={data}
          minute={column.minute}
          games={column.games}
          at={(picked + 0.5) / columns.length}
          all={finder(column.minute)}
        />
      )}
    </div>
  )
}

/**
 * The games of a minute in a card under the chart, the shortest first: each its clock and its two teams, opening the
 * game; past a few, a link opens them all in the finder.
 */
function MinuteCard({
  data,
  minute,
  games,
  at,
  all,
}: {
  data: StatsData
  minute: number
  games: FeedGame[]
  at: number
  all: string
}) {
  const { text, languageTag } = useStreamLocale()
  const { teams } = data.view.content
  const sorted = [...games].sort((x, y) => x.seconds! - y.seconds!)
  const shown = sorted.slice(0, LISTED)
  const team = (id: string | null, lost = false) => {
    const found = id ? teams[id] : null
    const name = found?.shortName || found?.name || ""
    return (
      <span className="tn-fact-minute-team" data-lost={lost || undefined}>
        <StreamImage src={found?.logoUrl} darkSrc={found?.logoDarkUrl} logo name={name} />
        <TeamName wide={name} compact={name} />
      </span>
    )
  }
  return (
    <div className="tn-fact-minute-card" style={{ "--at": at } as CSSProperties}>
      <p>
        <b>{text(`${minute}–${minute + 1} phút`, `${minute}–${minute + 1} min`)}</b>
        <span>{gamesText(games.length, text, languageTag)}</span>
      </p>
      {shown.length > 0 && (
        <ol>
          {shown.map((game) => {
            const sides = gameTeams(game)
            return (
              <li key={game.id}>
                <Link to={`/games/${game.id}`}>
                  <b>{clock(game.seconds!)}</b>
                  {sides && (
                    <span className="tn-fact-minute-teams">
                      {team(sides.first)}
                      {sides.second && (
                        <>
                          <span>{sides.won ? text("thắng", "beat") : text("gặp", "against")}</span>
                          {team(sides.second, sides.won)}
                        </>
                      )}
                    </span>
                  )}
                </Link>
              </li>
            )
          })}
        </ol>
      )}
      {games.length > LISTED && (
        <Link className="tn-fact-minute-all" to={all}>
          {text(
            `Xem cả ${gamesText(games.length, text, languageTag)}`,
            `See all ${gamesText(games.length, text, languageTag)}`,
          )}
        </Link>
      )}
    </div>
  )
}

/** The four lengths a reader asks about, each with its games. */
function Lengths({ data }: { data: StatsData }) {
  const { text, languageTag } = useStreamLocale()
  const lengths = lengthCounts(findGames(data.feed.games, NOTHING_ASKED)).filter(({ games }) => games > 0)
  return (
    <ul className="tn-fact-spans">
      {lengths.map(({ key, min, max, games }) => (
        <li key={key} data-band={LENGTHS.findIndex((length) => length.key === key)}>
          <Link to={statsHref(data.view.id, { question: { min, max }, scope: data.period?.key })}>
            <b>{gamesText(games, text, languageTag)}</b>
            <span>{capital(lengthWords({ min, max }, text))}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/**
 * Games by their length, each on one line: its clock, the team that won and the team it beat, each team leading to
 * its page; the rest of the line opens the game, under its video where that is known. Where it stands is said to a
 * screen reader.
 */
function Extremes({ data, title, games }: { data: StatsData; title: string; games: FeedGame[] }) {
  const { text, languageTag } = useStreamLocale()
  const names = namesOf(data.view, text)
  return (
    <section>
      {games.length > 1 && <h4>{title}</h4>}
      <ol>
        {games.map((game) => {
          const round = game.entry ? matchRound(game.entry, languageTag) : null
          const place = [
            round ?? (game.day && dayMonth(game.day, languageTag)),
            text(`ván ${game.number}`, `game ${game.number}`),
          ]
            .filter(Boolean)
            .join(", ")
          const length = clock(game.seconds!)
          const teams = gameTeams(game)
          return (
            <FactRow
              key={game.id}
              to={`/games/${game.id}`}
              nested
              art={
                <b className="tn-fact-clock" data-band={bandOf(Math.floor(game.seconds! / 60))}>
                  {length}
                </b>
              }
              said={[length, teams && teamsSaid(teams, names.team, text), place].filter(Boolean).join(", ")}
            >
              {teams && <FactTeams view={data.view} teams={teams} />}
            </FactRow>
          )
        })}
      </ol>
    </section>
  )
}
