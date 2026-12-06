import type { CSSProperties } from "react"
import type { ObjectiveKind, PublishedGame, Side, TeamContent } from "@aov/community-contracts"
import { fightPlace } from "@aov/ui/lib/fight-places"
import { ObjectiveMark, PlaceMark } from "../../../components/objective-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import type { FightRow } from "../../../lib/fight-story"
import { clock } from "../../../lib/tournament-model"
import { OBJECTIVE_NAMES } from "./game-track"
import "./fight-card.css"

/** What a fight took, as a chip names it. */
const TAKEN: Record<ObjectiveKind, readonly [string, string]> = {
  DARK_SLAYER: ["Caesar", "Dark Slayer"],
  ABYSSAL_DRAGON: ["Rồng", "Abyssal Dragon"],
  TURRET: ["Trụ", "Tower"],
  BASE: ["Nhà chính", "Base"],
  OTHER: ["Mục tiêu", "Objective"],
}

/** The two sides of a game as its page orders them: the series' first team, then the other. */
export type GameSides = {
  order: [Side, Side]
  team: Record<Side, TeamContent | undefined>
  name: Record<Side, string>
}

export function useGameSides(game: PublishedGame): GameSides {
  const { text } = useStreamLocale()
  const teamOf = (side: Side) => game.teams[game.content.sides.find((item) => item.side === side)?.teamId ?? ""]
  const first = game.content.sides.find((side) => side.teamId === game.series.teamAId)?.side ?? "BLUE"
  const team = { BLUE: teamOf("BLUE"), RED: teamOf("RED") }
  const name = (side: Side) =>
    team[side]?.shortName ||
    team[side]?.name ||
    (side === "BLUE" ? text("Bên xanh", "Blue side") : text("Bên đỏ", "Red side"))
  return { order: [first, first === "BLUE" ? "RED" : "BLUE"], team, name: { BLUE: name("BLUE"), RED: name("RED") } }
}

/** The words of a fight: who came out ahead, the lives each side took, the ahead side first, and all of it at once. */
export function useFightWords(sides: GameSides) {
  const { text } = useStreamLocale()
  const outcome = (row: FightRow) =>
    row.trade
      ? text("Trao đổi chiêu", "Skills traded")
      : row.ahead
        ? text(`${sides.name[row.ahead]} có lợi`, `${sides.name[row.ahead]} came out ahead`)
        : text("Cân nhau", "Even")
  const lives = (row: FightRow) => {
    if (!row.lives || row.trade) return null
    const [first, second] = row.ahead === sides.order[1] ? [sides.order[1], sides.order[0]] : sides.order
    return `${row.lives[first]}–${row.lives[second]}`
  }
  const sentence = (row: FightRow) => {
    const { fight } = row
    const place = fightPlace(fight.place)
    const where = place ? text(place.name, place.en) : fight.place
    const took = row.objectives.map((event) => {
      const taken = text(...OBJECTIVE_NAMES[event.objective ?? "OTHER"])
      return event.side
        ? `${sides.name[event.side]} ${taken.charAt(0).toLocaleLowerCase("vi-VN")}${taken.slice(1)}`
        : taken
    })
    const count = lives(row)
    return [
      text(`Giao tranh ${row.number}`, `Fight ${row.number}`),
      `${clock(fight.fromSeconds)}–${clock(fight.toSeconds)}`,
      where,
      row.trade ? text("trao đổi chiêu, không ai chết", "skills traded, nobody died") : outcome(row),
      count && text(`${count} mạng`, `${count} kills`),
      ...took,
    ]
      .filter(Boolean)
      .join(", ")
  }
  return { outcome, lives, sentence }
}

const picture = (videoId: string) => `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/mqdefault.jpg`

/**
 * One teamfight: the team that came out ahead and by how many lives, where on the battlefield it happened, what it took
 * and what the editor noted. A highlight wears a star, and its Short, from the organizer's own channel, plays from the
 * card. `slot` is the half of the page of the team ahead, nothing for an even fight.
 */
export function FightCard({
  game,
  row,
  sides,
  slot,
  onShort,
}: {
  game: PublishedGame
  row: FightRow
  sides: GameSides
  slot: "a" | "b" | null
  onShort: (row: FightRow) => void
}) {
  const { text } = useStreamLocale()
  const words = useFightWords(sides)
  const { fight, ahead } = row
  const place = fightPlace(fight.place)
  const count = words.lives(row)
  const team = ahead ? sides.team[ahead] : undefined
  return (
    <article
      className="tn-fight"
      id={`${game.id}-fight-${row.number}`}
      data-slot={slot ?? undefined}
      data-side={ahead ?? undefined}
      data-highlight={fight.highlight || undefined}
      aria-label={words.sentence(row)}
    >
      <p className="tn-fight-head">
        {ahead && <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={sides.name[ahead]} />}
        <b>{words.outcome(row)}</b>
        {count && (
          <span className="tn-fight-lives">
            {count}
            <small>{text("mạng", "kills")}</small>
          </span>
        )}
        {row.trade && <small>{text("không ai chết", "nobody died")}</small>}
        {fight.highlight && (
          <span className="tn-fight-star">
            <StreamIcon name="star" size={12} />
            Highlight
          </span>
        )}
      </p>
      {(fight.place || row.objectives.length > 0) && (
        <p className="tn-fight-chips">
          {fight.place && (
            <span className="tn-fight-chip">
              {place && <PlaceMark place={place} size={16} />}
              {place ? text(place.name, place.en) : fight.place}
            </span>
          )}
          {row.objectives.map((event) => (
            <span key={event.id} className="tn-fight-chip" data-side={event.side ?? undefined}>
              <ObjectiveMark objective={event.objective ?? "OTHER"} size={16} />
              {text(...TAKEN[event.objective ?? "OTHER"])}
              {event.side && event.side !== ahead && <small>{sides.name[event.side]}</small>}
            </span>
          ))}
        </p>
      )}
      {fight.note && <p className="tn-fight-note">{fight.note}</p>}
      {fight.videoId && (
        <button
          type="button"
          className="tn-fight-short"
          style={{ "--shot": `url("${picture(fight.videoId)}")` } as CSSProperties}
          aria-label={text(`Xem Short của giao tranh ${row.number}`, `Watch the Short of fight ${row.number}`)}
          onClick={() => onShort(row)}
        >
          <StreamIcon name="play" size={14} />
          <span>Short</span>
        </button>
      )}
    </article>
  )
}
