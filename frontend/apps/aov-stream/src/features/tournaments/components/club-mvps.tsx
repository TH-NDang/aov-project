import { Link } from "react-router"
import { EntityPageLink, EntityPicture } from "../../../components/go-link"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { gamesText } from "../../../lib/feed-words"
import { statsHref } from "../../../lib/statistics-routes"
import { mvpRecords, type MvpRecord } from "../../../lib/team-draft-model"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./club-mvps.css"

/** Players the statistics show before the whole board opens in the panel: one row on a wide screen, two on a phone. */
const SHOWN = 6

/** A player named the best of games, as a small upright card: place and team, the name, then how many games. */
function Mvp({ data, record, rank }: { data: StatsData; record: MvpRecord; rank: number }) {
  const { text, languageTag } = useStreamLocale()
  const { view, period } = data
  // The finder only knows the players the competition names.
  const known = view.content.players[record.playerId]?.nickname
  const team = record.teamId ? view.content.teams[record.teamId] : undefined
  const name = known ?? text("Chưa rõ tên", "Name not known")
  const games = record.games.length
  const count = gamesText(games, text, languageTag)
  const figure = (
    <>
      <b>{games.toLocaleString(languageTag)}</b>
      <small>{text("ván MVP", games === 1 ? "MVP game" : "MVP games")}</small>
    </>
  )
  return (
    <li data-first={rank === 1 || undefined}>
      <span className="tn-club-mvp-top">
        <span className="tn-club-mvp-rank">{rank}</span>
        {team && (
          <EntityPicture kind="TEAM" id={record.teamId}>
            <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.shortName || team.name} />
          </EntityPicture>
        )}
      </span>
      <strong className="tn-club-mvp-name">
        {known ? <EntityPageLink kind="PLAYER" id={record.playerId} name={name} /> : name}
      </strong>
      <small className="tn-club-mvp-team">{team ? team.shortName || team.name : " "}</small>
      {known ? (
        <Link
          className="tn-club-mvp-count"
          to={statsHref(view.id, { question: { player: record.playerId, mvp: true }, scope: period?.key })}
          aria-label={text(`${count} ${name} là MVP`, `${count} with ${name} as the MVP`)}
        >
          {figure}
        </Link>
      ) : (
        <span className="tn-club-mvp-count">{figure}</span>
      )}
    </li>
  )
}

/** Cards of players named MVP, the most often first; players with as many games share a place. */
function MvpCards({ data, records, shown }: { data: StatsData; records: MvpRecord[]; shown: number }) {
  const rankOf = (games: number) => records.findIndex((record) => record.games.length === games) + 1
  return (
    <ol className="tn-club-mvps">
      {records.slice(0, shown).map((record) => (
        <Mvp key={record.playerId} data={data} record={record} rank={rankOf(record.games.length)} />
      ))}
    </ol>
  )
}

/**
 * Who was named the best of a game most often: the first few as small cards in a row, with the way to every one of
 * them in the panel over the statistics. Nothing shows while no game names anyone.
 */
export function ClubMvps({ data }: { data: StatsData }) {
  const { text } = useStreamLocale()
  const records = mvpRecords(data.feed)
  if (!records.length) return null
  const all = records.length
  return (
    <Section
      title={text("MVP nhiều nhất", "Most MVPs")}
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
      <MvpCards data={data} records={records} shown={SHOWN} />
    </Section>
  )
}

/** Every player named the best of a game, in the panel over the statistics. */
export function MvpBoard({ data }: { data: StatsData }) {
  const records = mvpRecords(data.feed)
  return <MvpCards data={data} records={records} shown={records.length} />
}
