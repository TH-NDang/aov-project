import type { CSSProperties } from "react"
import { Link } from "react-router"
import { FoldButton } from "../../../components/fold-button"
import { useStreamLocale } from "../../../components/stream-locale"
import { gamesText } from "../../../lib/feed-words"
import type { Question } from "../../../lib/finder-model"
import { heroTeams, type HeroRecord, type HeroTeam } from "../../../lib/hero-model"
import { namesOf } from "../../../lib/question-words"
import { statsHref } from "../../../lib/statistics-routes"
import { useFold } from "../../../lib/use-fold"
import { GameTallyLegend } from "./game-marks"
import { HeroPlayers } from "./hero-players"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./hero-teams.css"

type Props = { data: StatsData; record: HeroRecord }
type ListProps = { data: StatsData; hero: HeroRecord["hero"]; teams: HeroTeam[] }

/** Teams listed before the reader asks for all of them. */
const BANNING = 10
/** The fewest games the longest bar of bans stands for, so that a single ban is a short one. */
const LEAST_SCALE = 6

/** A team in the middle of two bars: the games it banned the hero in, and those the hero was banned against it in. */
function BanRow({
  data,
  hero,
  team,
  most,
}: {
  data: StatsData
  hero: HeroRecord["hero"]
  team: HeroTeam
  most: number
}) {
  const { text, languageTag } = useStreamLocale()
  const name = namesOf(data.view, text).team(team.teamId)
  const scope = data.period?.key
  const half = (key: "own" | "against", count: number, question: Partial<Question>, label: string) => {
    const content = (
      <>
        <span>{count.toLocaleString(languageTag)}</span>
        <i style={{ "--share": count / most } as CSSProperties} aria-hidden="true" />
      </>
    )
    return count > 0 ? (
      <Link data-half={key} to={statsHref(data.view.id, { question, scope })} aria-label={label}>
        {content}
      </Link>
    ) : (
      <span data-half={key}>{content}</span>
    )
  }
  const [own, against] = [team.bans, team.bannedAgainst].map((count) => gamesText(count, text, languageTag))
  return (
    <li className="tn-hh-ban">
      {half(
        "own",
        team.bans,
        { team: team.teamId, banA: [hero] },
        text(`${name} cấm ${hero.name}: ${own}`, `${name} banned ${hero.name}: ${own}`),
      )}
      <Link data-team="" to={statsHref(data.view.id, { part: "teams", team: team.teamId, scope })}>
        {name}
      </Link>
      {half(
        "against",
        team.bannedAgainst,
        { team: team.teamId, banB: [hero] },
        text(`${hero.name} bị cấm khi gặp ${name}: ${against}`, `${hero.name} banned against ${name}: ${against}`),
      )}
    </li>
  )
}

/** The teams that ban the hero or meet its bans, the one that bans it most first. */
function BanList({ data, hero, teams }: ListProps) {
  const { text } = useStreamLocale()
  const fold = useFold(teams, BANNING, `bans:${hero.key}`)
  const most = Math.max(LEAST_SCALE, ...teams.flatMap(({ bans, bannedAgainst }) => [bans, bannedAgainst]))
  return (
    <>
      <p className="tn-hh-ban-heads" aria-hidden="true">
        <span>{text("đội này cấm", "banned by the team")}</span>
        <span>{text("bị cấm khi gặp đội này", "banned against the team")}</span>
      </p>
      <ul className="tn-hh-bans">
        {fold.rows.map((team) => (
          <BanRow key={team.teamId} data={data} hero={hero} team={team} most={most} />
        ))}
      </ul>
      <FoldButton fold={fold} more={text(`Xem cả ${teams.length} đội`, `Show all ${teams.length} teams`)} />
    </>
  )
}

/** The players of a hero, and beside them the teams that ban it and meet its bans. */
export function HeroTeams({ data, record }: Props) {
  const { text } = useStreamLocale()
  const teams = heroTeams(record)
  const playing = teams.filter(({ picks }) => picks.length > 0)
  const banning = teams
    .filter(({ bans, bannedAgainst }) => bans + bannedAgainst > 0)
    .sort((x, y) => y.bans - x.bans || y.bannedAgainst - x.bannedAgainst)
  if (!teams.length) return null
  return (
    <div className="tn-hh-sides" data-alone={!playing.length || !banning.length || undefined}>
      {playing.length > 0 && (
        <Section title={text("Ai chơi", "Who plays it")} note={<GameTallyLegend />}>
          <HeroPlayers data={data} record={record} />
        </Section>
      )}
      {banning.length > 0 && (
        <Section title={text("Đội nào cấm", "Who bans it")}>
          <BanList data={data} hero={record.hero} teams={banning} />
        </Section>
      )}
    </div>
  )
}
