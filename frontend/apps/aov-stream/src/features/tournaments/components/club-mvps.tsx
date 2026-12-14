import { Link } from "react-router"
import { FoldButton } from "../../../components/fold-button"
import { EntityPageLink, EntityPicture } from "../../../components/go-link"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { gamesText } from "../../../lib/feed-words"
import { statsHref } from "../../../lib/statistics-routes"
import { mvpRecords, type MvpRecord } from "../../../lib/team-draft-model"
import { useFold } from "../../../lib/use-fold"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./club-mvps.css"

/** Players the list opens with. */
const SHOWN = 10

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
      <small>{text("ván", games === 1 ? "game" : "games")}</small>
    </>
  )
  return (
    <li data-first={rank === 1 || undefined}>
      <span className="tn-club-mvp-rank">{rank}</span>
      {team ? (
        <EntityPicture kind="TEAM" id={record.teamId}>
          <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.shortName || team.name} />
        </EntityPicture>
      ) : (
        <span />
      )}
      <span className="tn-club-mvp-name">
        <strong>{known ? <EntityPageLink kind="PLAYER" id={record.playerId} name={name} /> : name}</strong>
        {team && <small>{team.shortName || team.name}</small>}
      </span>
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

/**
 * Who was named the best of a game most often, as a board of small tiles: place, team, player and the games they were
 * named in. Players with as many games share a place. Nothing shows while no game names anyone.
 */
export function ClubMvps({ data }: { data: StatsData }) {
  const { text } = useStreamLocale()
  const records = mvpRecords(data.feed)
  const fold = useFold(records, SHOWN, "mvps")
  if (!records.length) return null
  const { rest } = fold
  const rankOf = (games: number) => records.findIndex((record) => record.games.length === games) + 1
  return (
    <Section title={text("MVP nhiều nhất", "Most MVPs")} rank="part">
      <ol className="tn-club-mvps">
        {fold.rows.map((record) => (
          <Mvp key={record.playerId} data={data} record={record} rank={rankOf(record.games.length)} />
        ))}
      </ol>
      <FoldButton
        fold={fold}
        more={text(`Xem thêm ${rest} tuyển thủ`, `Show ${rest} more ${rest === 1 ? "player" : "players"}`)}
      />
    </Section>
  )
}
