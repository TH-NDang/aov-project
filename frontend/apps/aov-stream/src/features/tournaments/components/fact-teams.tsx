import type { ReactNode } from "react"
import type { CompetitionView } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import type { FeedGame } from "../../../lib/game-feed"
import type { Say } from "../../../lib/watch-words"
import { TeamTag } from "./team-tag"
import "./fact-teams.css"

/** The teams of a game: the winner first where there is one, else blue before red; null where it names none. */
export type GameTeams = { first: string; second: string | null; won: boolean }

export function gameTeams({ sides, winner }: Pick<FeedGame, "sides" | "winner">): GameTeams | null {
  const won = sides.find(({ side }) => side === winner)?.teamId
  const lost = sides.find(({ side }) => side !== winner)?.teamId
  if (winner && won && lost) return { first: won, second: lost, won: true }
  const [first, second] = sides.map(({ teamId }) => teamId).filter((id): id is string => !!id)
  return first ? { first, second: second ?? null, won: false } : null
}

/** The teams of a game in a sentence, for a screen reader. */
export function teamsSaid({ first, second, won }: GameTeams, name: (id: string) => string, text: Say) {
  if (!second) return name(first)
  const [one, other] = [name(first), name(second)]
  return won
    ? text(`${one} thắng ${other}`, `${one} beat ${other}`)
    : text(`${one} gặp ${other}`, `${one} against ${other}`)
}

/**
 * Two teams on a line, each its logo and short name leading to its page and showing it at a glance first: the winner,
 * the word between them, and the team it beat, which steps back. What follows them, such as the score, comes after.
 */
export function FactTeams({
  view,
  teams: { first, second, won },
  children,
}: {
  view: CompetitionView
  teams: GameTeams
  children?: ReactNode
}) {
  const { text } = useStreamLocale()
  return (
    <span className="tn-fact-teams">
      <TeamTag view={view} id={first} />
      {second && (
        <>
          <span>{won ? text("thắng", "beat") : text("gặp", "against")}</span>
          <TeamTag view={view} id={second} lost={won} />
        </>
      )}
      {children}
    </span>
  )
}
