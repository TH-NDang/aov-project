import { Link } from "react-router"
import { FoldButton } from "../../../components/fold-button"
import { StreamImage } from "../../../components/stream-image"
import { TeamName } from "../../../components/team-name"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { gamesText } from "../../../lib/feed-words"
import { heroTeams, tally, type HeroRecord, type HeroTeam } from "../../../lib/hero-model"
import { namesOf } from "../../../lib/question-words"
import { ENOUGH_FOR_SHARE, shareText } from "../../../lib/shares"
import { statsHref } from "../../../lib/statistics-routes"
import { useFold } from "../../../lib/use-fold"
import { FigureCell, FigureTable, wonTone } from "./figure-table"
import { HeroPlayers } from "./hero-players"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./hero-teams.css"

type Props = { data: StatsData; record: HeroRecord }

/** Teams listed before the reader asks for all of them. */
const SHOWN = 8

/** A team and the hero: the games it picked it in and how they ended, those it banned it in, and those it met its ban. */
function TeamLine({ data, hero, team }: { data: StatsData; hero: HeroRecord["hero"]; team: HeroTeam }) {
  const { text, languageTag } = useStreamLocale()
  const scope = data.period?.key
  const name = namesOf(data.view, text).team(team.teamId)
  const known = data.view.content.teams[team.teamId]
  const short = known?.shortName || name
  const number = (value: number) => value.toLocaleString(languageTag)
  const games = (count: number) => gamesText(count, text, languageTag)
  const { wins, losses } = tally(team.picks.map(({ won }) => won))
  const picked = team.picks.length
  const record = text(`thắng ${number(wins)}, thua ${number(losses)}`, `won ${number(wins)}, lost ${number(losses)}`)
  const asked = (question: object) => statsHref(data.view.id, { question: { team: team.teamId, ...question }, scope })
  return (
    <tr>
      <th scope="row">
        {/* Five columns leave the name little room: the short name stands, the whole one is in its tip. */}
        <Tip label={name}>
          <Link
            className="tn-hh-team"
            to={statsHref(data.view.id, { part: "teams", team: team.teamId, scope })}
            aria-label={name}
          >
            <StreamImage src={known?.logoUrl} darkSrc={known?.logoDarkUrl} logo name={short} />
            <b>
              <TeamName wide={short} compact={short} />
            </b>
          </Link>
        </Tip>
      </th>
      <FigureCell
        figure={{
          main: picked ? number(picked) : "–",
          said: picked
            ? text(
                `${name} chọn ${hero.name} ${games(picked)}, ${record}`,
                `${name} picked ${hero.name} in ${games(picked)}, ${record}`,
              )
            : text(`${name} chưa chọn ${hero.name}`, `${name} never picked ${hero.name}`),
          to: picked ? asked({ pick: [hero] }) : null,
        }}
      />
      <FigureCell
        figure={{
          main: picked >= ENOUGH_FOR_SHARE ? shareText(wins, wins + losses) : "–",
          under: picked ? record : undefined,
          tone: picked >= ENOUGH_FOR_SHARE ? wonTone(wins, losses) : undefined,
          said: picked
            ? text(`${name} với ${hero.name}: ${record}`, `${name} with ${hero.name}: ${record}`)
            : text(`${name} chưa chọn ${hero.name}`, `${name} never picked ${hero.name}`),
          to: picked ? asked({ pick: [hero] }) : null,
        }}
      />
      <FigureCell
        figure={{
          main: team.bans ? number(team.bans) : "–",
          said: text(
            `${name} cấm ${hero.name}: ${games(team.bans)}`,
            `${name} banned ${hero.name}: ${games(team.bans)}`,
          ),
          to: team.bans ? asked({ banA: [hero] }) : null,
        }}
      />
      <FigureCell
        figure={{
          main: team.bannedAgainst ? number(team.bannedAgainst) : "–",
          said: text(
            `Đối thủ của ${name} cấm ${hero.name}: ${games(team.bannedAgainst)}`,
            `${name}'s opponents banned ${hero.name}: ${games(team.bannedAgainst)}`,
          ),
          to: team.bannedAgainst ? asked({ banB: [hero] }) : null,
        }}
      />
    </tr>
  )
}

/** Every team and the hero, the one that dealt with it most first. */
function TeamTable({ data, hero, teams }: { data: StatsData; hero: HeroRecord["hero"]; teams: HeroTeam[] }) {
  const { text } = useStreamLocale()
  const fold = useFold(teams, SHOWN, `hero-teams:${hero.key}`)
  return (
    <>
      <FigureTable
        label={text(`Các đội và ${hero.name}`, `The teams and ${hero.name}`)}
        first={text("Đội", "Team")}
        heads={[
          {
            key: "picks",
            name: text("Chọn", "Picked"),
            counts: text("Số ván đội này chọn tướng", "Games the team picked it"),
          },
          {
            key: "won",
            name: text("Tỷ lệ thắng", "Win rate"),
            counts: text("Thắng, trên số ván đội này chọn tướng", "Won, of the games the team picked it"),
          },
          {
            key: "bans",
            name: text("Cấm", "Banned"),
            counts: text("Số ván đội này cấm tướng", "Games the team banned it"),
          },
          {
            key: "against",
            name: [text("Bị cấm", "Banned"), text("khi gặp", "against")],
            counts: text("Số ván đối thủ cấm tướng khi gặp đội này", "Games the team's opponents banned it"),
          },
        ]}
      >
        {fold.rows.map((team) => (
          <TeamLine key={team.teamId} data={data} hero={hero} team={team} />
        ))}
      </FigureTable>
      <FoldButton fold={fold} more={text(`Xem cả ${teams.length} đội`, `Show all ${teams.length} teams`)} />
    </>
  )
}

/** Who plays the hero, and every team with it: picked, banned, or met its ban. */
export function HeroTeams({ data, record }: Props) {
  const { text } = useStreamLocale()
  const teams = heroTeams(record).sort(
    (x, y) =>
      y.picks.length + y.bans + y.bannedAgainst - (x.picks.length + x.bans + x.bannedAgainst) ||
      y.picks.length - x.picks.length,
  )
  const playing = teams.some(({ picks }) => picks.length > 0)
  if (!teams.length) return null
  return (
    <div className="tn-hh-sides" data-alone={!playing || undefined}>
      {playing && (
        <Section title={text("Ai chơi", "Who plays it")}>
          <HeroPlayers data={data} record={record} />
        </Section>
      )}
      <Section title={text("Theo đội", "By team")}>
        <TeamTable data={data} hero={record.hero} teams={teams} />
      </Section>
    </div>
  )
}
