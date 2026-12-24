import { useMemo } from "react"
import { useNavigate } from "react-router"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import {
  isScored,
  laneFields,
  PLAYER_AXES,
  shapeOf,
  standingOf,
  standoutAxes,
  type LaneMember,
  type PlayerAxis,
} from "../../../lib/lane-field"
import {
  axisFigure,
  axisName,
  axisPlaceTold,
  axisTold,
  axisUnit,
  fieldNote,
  placeText,
  scoreFigure,
  scoreRule,
  scoreTold,
  standoutText,
  unscoredText,
} from "../../../lib/lane-field-words"
import { betterPlace } from "../../../lib/peer-places"
import { statsHref } from "../../../lib/statistics-routes"
import { PeerTable, type PeerRow } from "./peer-table"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./stats-player-field.css"

/** What a player leads and lags the lane in, in a line of words each; nothing where they do neither. */
function Standouts({ member }: { member: LaneMember }) {
  const { text } = useStreamLocale()
  const { strong, weak } = standoutAxes(member)
  const line = (axes: PlayerAxis[], way: "strong" | "weak", name: string, tip: string) =>
    axes.length > 0 && (
      <p>
        <Tip label={tip}>
          <b className="hub-told">{name}</b>
        </Tip>{" "}
        {standoutText(axes, way, text)}
      </p>
    )
  if (!strong.length && !weak.length) return null
  return (
    <div className="tn-player-standouts">
      {line(
        strong,
        "strong",
        text("Mạnh:", "Strong:"),
        text("Trong nhóm 20% đứng đầu của đường", "Among the first 20% of the lane"),
      )}
      {line(
        weak,
        "weak",
        text("Yếu:", "Weak:"),
        text("Trong nhóm 20% đứng cuối của đường", "Among the last 20% of the lane"),
      )}
    </div>
  )
}

/**
 * A player set against the others of their lane: where they stand in each figure, the score those places make, and the
 * same of the middle of the lane or of another player the reader picks. Nothing while too little was read to tell.
 */
export function PlayerField({
  data: { view, feed, period },
  playerId,
  versus,
}: {
  data: StatsData
  playerId: string
  versus: string | null
}) {
  const { text, languageTag } = useStreamLocale()
  const navigate = useNavigate()
  const standing = useMemo(() => standingOf(laneFields(feed), playerId), [feed, playerId])
  if (!standing) return null
  const { field, member } = standing
  const nameOf = (id: string) => view.content.players[id]?.nickname || text("Chưa rõ tên", "Name not known")
  const peer = field.members.find((item) => item.playerId === versus && versus !== playerId) ?? null
  const middle = text("Mức giữa", "The middle")
  // Who the chart sets the player against.
  const set = peer ? nameOf(peer.playerId) : text("mức giữa của đường", "the middle of the lane")
  const score = (of: LaneMember) => ({
    value: scoreFigure(of.score.value, languageTag),
    told: scoreTold(of, field, text, languageTag),
    place: placeText(of.score, text),
  })
  const figure = (of: LaneMember, axis: PlayerAxis) => {
    const place = of.places[axis]
    return {
      value: axisFigure(axis, place?.value ?? null, languageTag),
      told: axisTold(of, axis, text, languageTag),
      place: place && placeText(place, text),
    }
  }
  const rows: PeerRow[] = [
    {
      key: "score",
      name: text("Điểm", "Score"),
      unit: text("từ 1 đến 10", "from 1 to 10"),
      own: score(member),
      other: peer ? score(peer) : { value: scoreFigure(field.middle.score!, languageTag) },
      better: peer && betterPlace(member.score, peer.score),
      lead: true,
    },
    ...PLAYER_AXES.map((axis): PeerRow => ({
      key: axis,
      name: axis === "deaths" ? text("Chết", "Deaths") : axisName(axis, text),
      unit: [axisUnit(axis, text), unscoredText(axis, text)].filter(Boolean).join(", "),
      own: figure(member, axis),
      other: peer ? figure(peer, axis) : { value: axisFigure(axis, field.middle[axis], languageTag) },
      better: isScored(axis) ? betterPlace(member.places[axis], peer?.places[axis] ?? null) : null,
    })),
  ]
  const others = field.members.filter((item) => item !== member)
  return (
    <Section
      title={text("So với người cùng đường", "Against the lane")}
      note={fieldNote(field, feed.games.length, text)}
      help={scoreRule(text)}
      rank="part"
    >
      <PeerTable
        axes={PLAYER_AXES.map((axis) => ({
          key: axis,
          name: axisName(axis, text),
          told: axisPlaceTold(member, axis, field, text, languageTag),
          quiet: !isScored(axis),
        }))}
        shape={shapeOf(member)}
        other={peer && shapeOf(peer)}
        chart={text(`Biểu đồ của ${nameOf(playerId)} so với ${set}`, `Chart of ${nameOf(playerId)} against ${set}`)}
        name={nameOf(playerId)}
        rows={rows}
        pick={{
          title: text("So với", "Compare with"),
          value: peer?.playerId ?? null,
          name: peer ? nameOf(peer.playerId) : middle,
          choices: [
            { key: null, name: text("Mức giữa của đường", "The middle of the lane"), mark: null },
            ...others.map((item) => {
              const team = item.teamId ? view.content.teams[item.teamId] : undefined
              return {
                key: item.playerId,
                name: nameOf(item.playerId),
                mark: (
                  <StreamImage
                    src={team?.logoUrl}
                    darkSrc={team?.logoDarkUrl}
                    logo
                    name={team?.shortName || team?.name || ""}
                  />
                ),
                note: scoreFigure(item.score.value, languageTag),
              }
            }),
          ],
          onChoose: (key) =>
            void navigate(statsHref(view.id, { player: playerId, versus: key, scope: period?.key }), {
              replace: true,
              preventScrollReset: true,
            }),
        }}
      >
        <Standouts member={member} />
      </PeerTable>
    </Section>
  )
}
