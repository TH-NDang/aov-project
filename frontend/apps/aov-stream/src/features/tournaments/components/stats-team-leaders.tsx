import { useMemo } from "react"
import { Link } from "react-router"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { TeamName } from "../../../components/team-name"
import { statsHref } from "../../../lib/statistics-routes"
import type { TeamRecord } from "../../../lib/team-draft-model"
import { byTeamFigure, teamField, type TeamFigure as Figure } from "../../../lib/team-figures"
import { LeaderCards } from "./leader-cards"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import { TeamFigure } from "./team-figure"
import { TeamWho } from "./who"

/** Teams a card names. */
const NAMED = 3

/**
 * The teams with the highest of three figures read as games ended, with the way to every team in numbers. Nothing while
 * no game was read.
 */
export function TeamLeaders({ data, records }: { data: StatsData; records: TeamRecord[] }) {
  const { text } = useStreamLocale()
  const field = useMemo(() => teamField(records), [records])
  const titles: Partial<Record<Figure, string>> = {
    lead: text("Hơn vàng mỗi ván", "Gold ahead per game"),
    kills: text("Hạ gục mỗi ván", "Kills per game"),
    monsters: text("Rồng và Tà thần giành được", "Dragons and Dark Slayers taken"),
  }
  const cards = Object.entries(titles).flatMap(([key, title]) => {
    const figure = key as Figure
    const [first, ...rest] = byTeamFigure(field.members, figure)
      .filter(({ places }) => places[figure])
      .slice(0, NAMED)
    if (!first) return []
    return {
      key,
      title,
      first: {
        who: <TeamWho data={data} teamId={first.teamId} />,
        value: <TeamFigure member={first} figure={figure} />,
      },
      rest: rest.map((member) => ({
        key: member.teamId,
        name: <TeamName team={data.view.content.teams[member.teamId]} fallback={text("Chưa rõ đội", "Unknown team")} />,
        value: <TeamFigure member={member} figure={figure} />,
      })),
    }
  })
  if (!cards.length) return null
  return (
    <Section
      title={text("Số liệu các đội", "Teams in numbers")}
      rank="part"
      control={
        <Link to={statsHref(data.view.id, { part: "clubs", scope: data.period?.key })}>
          {text(`Cả ${records.length} đội`, `All ${records.length} teams`)}
          <StreamIcon name="chevronRight" size={15} />
        </Link>
      }
    >
      <LeaderCards cards={cards} />
    </Section>
  )
}
