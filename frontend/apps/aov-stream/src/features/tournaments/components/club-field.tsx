import { useMemo } from "react"
import { useNavigate } from "react-router"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { clubOrder } from "../../../lib/club-model"
import { betterPlace } from "../../../lib/peer-places"
import { namesOf } from "../../../lib/question-words"
import { statsHref } from "../../../lib/statistics-routes"
import { teamRecords } from "../../../lib/team-draft-model"
import {
  figureHead,
  figureName,
  figureUnit,
  teamFigure,
  teamPlaceShort,
  teamPlaceText,
  teamTold,
} from "../../../lib/team-figure-words"
import {
  isCharted,
  isNeutral,
  TEAM_AXES,
  teamField,
  teamShape,
  teamValue,
  type TeamFigure,
  type TeamMember,
} from "../../../lib/team-figures"
import { PeerTable, type PeerRow } from "./peer-table"
import { Section } from "./section"
import type { StatsData } from "./stats-data"

/** The lines of the table: the figures of the chart, then the kills made and given away. */
const ROWS: TeamFigure[] = ["won", "blue", "red", "lead", "towers", "dragons", "slayers", "kills", "given", "length"]

/**
 * A team set against the others of the competition in the figures read as games ended: its place in each, beside the
 * middle of the field or another team the reader picks. Nothing while too little was read, or too few teams played.
 */
export function ClubField({ data, teamId, versus }: { data: StatsData; teamId: string; versus: string | null }) {
  const { text, languageTag } = useStreamLocale()
  const navigate = useNavigate()
  const { view, feed, period } = data
  const field = useMemo(() => teamField(clubOrder(view, teamRecords(feed), period)), [view, feed, period])
  const names = namesOf(view, text)
  const member = field.members.find((item) => item.teamId === teamId)
  if (!member || !isCharted(field, member)) return null
  const others = field.members.filter((item) => item !== member && isCharted(field, item))
  const peer = others.find((item) => item.teamId === versus) ?? null
  // Who the chart sets the team against.
  const set = peer ? names.team(peer.teamId) : text("mức giữa các đội", "the middle of the teams")
  const told = (of: TeamMember, figure: TeamFigure) => teamTold(of.sums, figure, of.games, text, languageTag)
  const cell = (of: TeamMember, figure: TeamFigure) => {
    const place = of.places[figure]
    return {
      value: teamFigure(figure, teamValue(of.sums, figure), languageTag),
      told: told(of, figure),
      place: place && teamPlaceShort(figure, place, text),
    }
  }
  const rows = ROWS.map((figure): PeerRow => ({
    key: figure,
    name: figureHead(figure, text),
    unit: figureUnit(figure, text),
    own: cell(member, figure),
    other: peer ? cell(peer, figure) : { value: teamFigure(figure, field.middle[figure], languageTag) },
    better: isNeutral(figure) ? null : betterPlace(member.places[figure], peer?.places[figure] ?? null),
  }))
  return (
    <Section
      title={text("So với các đội", "Against the teams")}
      note={text(`hạng trong ${field.members.length} đội`, `places among ${field.members.length} teams`)}
    >
      <PeerTable
        axes={TEAM_AXES.map((axis) => {
          const place = member.places[axis]
          return {
            key: axis,
            name: figureName(axis, text),
            told: place && { label: teamPlaceText(axis, place, text), line: told(member, axis)?.label ?? "" },
            quiet: isNeutral(axis),
          }
        })}
        shape={teamShape(member)}
        other={peer && teamShape(peer)}
        chart={text(`Biểu đồ của ${names.team(teamId)} so với ${set}`, `Chart of ${names.team(teamId)} against ${set}`)}
        name={names.team(teamId)}
        rows={rows}
        pick={{
          title: text("So với", "Compare with"),
          value: peer?.teamId ?? null,
          name: peer ? names.team(peer.teamId) : text("Mức giữa", "Middle"),
          choices: [
            { key: null, name: text("Mức giữa các đội", "The middle of the teams"), mark: null },
            ...others.map((item) => {
              const team = view.content.teams[item.teamId]
              return {
                key: item.teamId,
                name: team?.name ?? names.team(item.teamId),
                mark: (
                  <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={names.team(item.teamId)} />
                ),
              }
            }),
          ],
          onChoose: (key) =>
            void navigate(statsHref(view.id, { part: "teams", team: teamId, versus: key, scope: period?.key }), {
              replace: true,
              preventScrollReset: true,
            }),
        }}
      />
    </Section>
  )
}
