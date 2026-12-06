import type { ReactNode } from "react"
import type { GameSide, PublishedGame, Selection } from "@aov/community-contracts"
import { BAN_FACE, BanSign } from "@aov/ui/components/draft-marks"
import { useStreamLocale } from "../../../components/stream-locale"
import { present, referenceName } from "../../../lib/tournament-model"
import type { Chapter, WatchMatch, WatchTeam } from "../../../lib/watch-types"
import { shortName } from "../../../lib/watch-words"
import { ReferenceArt } from "./reference-art"
import "./watch-board.css"

/** How many heroes a side plays with. */
export const SEATS = 5

/** The side a team played a game on, with its bans and its seats. */
export const sideOf = ({ game, sides }: Chapter, team: WatchTeam): GameSide | undefined =>
  game.content.sides.find(({ side }) => side === sides[team])

/** The head of one side: its team, and the side of the map it plays. */
export function SideHead({
  match,
  chapter,
  team,
  children,
}: {
  match: WatchMatch
  chapter: Chapter
  team: WatchTeam
  children?: ReactNode
}) {
  const { text } = useStreamLocale()
  const side = chapter.sides[team]
  const name = side && (side === "BLUE" ? text("Bên xanh", "Blue side") : text("Bên đỏ", "Red side"))
  return (
    <div className="tn-room-head" data-side={side ?? undefined}>
      <p>
        <b title={match.teams[team].name}>{shortName(match, team)}</b>
        {name && <span>{name}</span>}
      </p>
      {children}
    </div>
  )
}

/** The bans of a side behind one "no" sign: the sign says it for all of them. */
export function BanRow({ children }: { children: ReactNode }) {
  return (
    <span className="tn-room-ban-row">
      <BanSign size={13} />
      {children}
    </span>
  )
}

/** The class and state of the place of a ban: the shared look of a ban, dashed where nobody saw or made one. */
export const banPlace = (hero: Selection | null | undefined) => ({
  className: `tn-room-ban ${BAN_FACE}`,
  "data-empty": !present(hero) || undefined,
})

/** A banned hero, greyed; a ban nobody saw or nobody made keeps its place. */
export function BanFace({ game, hero }: { game: PublishedGame; hero: Selection | null | undefined }) {
  return present(hero) ? (
    <ReferenceArt catalog={game.catalog} kind="heroes" selection={hero} />
  ) : (
    <i aria-hidden="true" />
  )
}

/** The names of the heroes of a game; what nobody recorded, or what was not banned at all, is said as such. */
export function useHeroNames(game: PublishedGame) {
  const { text } = useStreamLocale()
  const name = (hero: Selection | null | undefined, unknown: string) =>
    present(hero) ? referenceName(game.catalog, "heroes", hero, unknown) : unknown
  return {
    pick: (hero?: Selection | null) => name(hero, text("Chưa rõ", "Unknown")),
    ban: (hero?: Selection | null) => name(hero, text("Không cấm hoặc chưa rõ", "No ban, or not seen")),
  }
}

/**
 * Both teams of a game, the first above the line and the second below it, as on the bar. Each half is a head and five
 * seats; `axis` stands between them.
 */
export function Board({
  heads,
  seats,
  axis,
}: {
  heads: Record<WatchTeam, ReactNode>
  /** Absent where nobody recorded who played. */
  seats: Record<WatchTeam, ReactNode> | null
  axis?: ReactNode
}) {
  return (
    <div className="tn-room-board">
      {heads.A}
      {seats?.A}
      {seats && axis}
      {seats?.B}
      {heads.B}
    </div>
  )
}
