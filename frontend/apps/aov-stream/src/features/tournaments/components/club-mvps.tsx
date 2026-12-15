import type { CSSProperties } from "react"
import { Link } from "react-router"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { gamesText } from "../../../lib/feed-words"
import { statsHref } from "../../../lib/statistics-routes"
import { mvpRecords, type MvpRecord } from "../../../lib/team-draft-model"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./club-mvps.css"

/** Players the statistics show before the whole ranking opens in the panel. */
const SHOWN = 6

/**
 * Columns of the ranking on a wide screen and on a phone, the places running down each column and on to the next: two
 * short ones on the statistics, more in the panel, which has the room.
 */
type Columns = { wide: number; narrow: number }
const SHORT: Columns = { wide: 2, narrow: 2 }
const WHOLE: Columns = { wide: 3, narrow: 2 }

/**
 * A player named the best of games, as one line of the ranking: the place, the team's logo, the name, the team, then
 * how many games named them, which the heading says once. The whole line opens those games.
 */
function Mvp({ data, record, rank }: { data: StatsData; record: MvpRecord; rank: number }) {
  const { text, languageTag } = useStreamLocale()
  const { view, period } = data
  // The search only knows the players the competition names.
  const known = view.content.players[record.playerId]?.nickname
  const team = record.teamId ? view.content.teams[record.teamId] : undefined
  const name = known ?? text("Chưa rõ tên", "Name not known")
  const games = record.games.length
  const parts = (
    <>
      <span className="tn-club-mvp-rank">{rank}</span>
      <span className="tn-club-mvp-logo">
        {team && <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.shortName || team.name} />}
      </span>
      <strong>{name}</strong>
      <small>{team ? team.shortName || team.name : ""}</small>
      <b>{games.toLocaleString(languageTag)}</b>
    </>
  )
  return (
    <li data-first={rank === 1 || undefined}>
      {known ? (
        <Link
          className="tn-club-mvp"
          to={statsHref(view.id, { question: { player: record.playerId, mvp: true }, scope: period?.key })}
          aria-label={text(
            `Hạng ${rank}, ${name}: ${gamesText(games, text, languageTag)} là MVP`,
            `Place ${rank}, ${name}: MVP of ${gamesText(games, text, languageTag)}`,
          )}
        >
          {parts}
        </Link>
      ) : (
        <span className="tn-club-mvp">{parts}</span>
      )}
    </li>
  )
}

/** Players named MVP in the order of their games, down one column and on to the next; as many share a place. */
function MvpRanking({
  data,
  records,
  shown,
  columns,
}: {
  data: StatsData
  records: MvpRecord[]
  shown: number
  columns: Columns
}) {
  const rankOf = (games: number) => records.findIndex((record) => record.games.length === games) + 1
  const listed = records.slice(0, shown)
  const rows = (count: number) => Math.max(1, Math.ceil(listed.length / count))
  const style = { "--mvp-rows": rows(columns.wide), "--mvp-rows-narrow": rows(columns.narrow) } as CSSProperties
  return (
    <ol className="tn-club-mvps" style={style}>
      {listed.map((record) => (
        <Mvp key={record.playerId} data={data} record={record} rank={rankOf(record.games.length)} />
      ))}
    </ol>
  )
}

/** What the numbers of the ranking count, said once beside its title. */
const useCounted = () => useStreamLocale().text("số ván MVP", "MVP games")

/**
 * Who was named the best of a game most often, as a short ranking in columns, with the way to every one of them in the
 * panel over the statistics. A line opens the games that named the player. Nothing shows while no game names anyone.
 */
export function ClubMvps({ data }: { data: StatsData }) {
  const { text } = useStreamLocale()
  const counted = useCounted()
  const records = mvpRecords(data.feed)
  if (!records.length) return null
  const all = records.length
  return (
    <Section
      title={text("MVP nhiều nhất", "Most MVPs")}
      note={counted}
      rank="part"
      control={
        all > SHOWN && (
          <Link to={statsHref(data.view.id, { part: "mvps", scope: data.period?.key })}>
            {text(`Cả ${all} tuyển thủ`, `All ${all} players`)}
            <StreamIcon name="chevronRight" size={15} />
          </Link>
        )
      }
    >
      <MvpRanking data={data} records={records} shown={SHOWN} columns={SHORT} />
    </Section>
  )
}

/** Every player named the best of a game, in the panel over the statistics; a line opens their games in it. */
export function MvpBoard({ data }: { data: StatsData }) {
  const counted = useCounted()
  const records = mvpRecords(data.feed)
  return (
    <div className="tn-club-mvp-board">
      <p className="tn-club-mvp-key">{counted}</p>
      <MvpRanking data={data} records={records} shown={records.length} columns={WHOLE} />
    </div>
  )
}
