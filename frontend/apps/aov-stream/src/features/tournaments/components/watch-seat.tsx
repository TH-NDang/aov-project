import type { GameSide, Participant, PublishedGame } from "@aov/community-contracts"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { MvpBadge } from "../../../components/mvp-badge"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { shownBuild, type SeatParts } from "../../../lib/build-view"
import { loadoutWords } from "../../../lib/build-words"
import { laneName } from "../../../lib/feed-words"
import { present, referenceName, UNKNOWN_REFERENCE } from "../../../lib/tournament-model"
import { focusCard } from "./card-focus"
import { LoadoutCard } from "./loadout-card"
import { isMvp, nicknameOf } from "./loadout-names"
import { ReferenceArt } from "./reference-art"
import { OpenKit, SeatItems, SeatKit } from "./seat-parts"
import "./watch-seat.css"

/** What the card of a seat keeps clear of: the edges of the window and, at its top, the bar of the app. */
const ROOM = { top: 72, right: 12, bottom: 12, left: 12 }

/**
 * A player whose hero is not picked yet while the game is being drafted: the row keeps its places, the face open and
 * the name of who will play it, and opens nothing.
 */
function OpenSeat({
  game,
  side,
  seat,
  parts,
  mirrored,
}: {
  game: PublishedGame
  side: GameSide
  seat: Participant
  parts: SeatParts
  mirrored: boolean
}) {
  const { text } = useStreamLocale()
  const nickname = nicknameOf(game, seat)
  const waiting = text("Chưa chọn tướng", "No hero picked yet")
  return (
    <span
      className="tn-seat"
      data-side={side.side}
      data-kitless={!parts.kit || undefined}
      data-itemless={!parts.items || undefined}
      data-mirrored={mirrored || undefined}
      data-open=""
    >
      <span className="sr-only">{`${laneName(seat.lane, text)}: ${nickname ? `${nickname}, ` : ""}${waiting}.`}</span>
      <span className="tn-seat-parts" aria-hidden="true">
        <span className="tn-seat-face" />
        <span className="tn-seat-name" data-hero={!nickname || undefined}>
          <span>{nickname ?? waiting}</span>
        </span>
        {parts.kit && <OpenKit arcana={parts.arcana} />}
        {parts.items && <SeatItems catalog={game.catalog} build={null} />}
      </span>
    </span>
  )
}

/**
 * One player of a side beside the video, on one row: the hero, with the turn of the draft it was picked at on its
 * corner and the word MVP over its foot for the best of the game; who played it, the spell, the main emblem and the
 * arcana page; the items the build ended with and every other item recorded (seat-parts.tsx). Pressed, the row opens all that is recorded of the player, as the sign at its corner says while it is pointed at.
 */
export function WatchSeat({
  game,
  side,
  seat,
  turn,
  parts,
  mirrored,
  open = false,
  onSeen,
}: {
  game: PublishedGame
  side: GameSide
  seat: Participant
  turn: number | null
  parts: SeatParts
  /** Whether it stands in the column on the right, which faces the one on the left. */
  mirrored: boolean
  /** Whether its card stands open as the row comes in, as a link to it asks; `onSeen` says that it was closed. */
  open?: boolean
  onSeen?: () => void
}) {
  const { text } = useStreamLocale()
  const { catalog } = game
  if (game.drafting && !present(seat.hero))
    return <OpenSeat game={game} side={side} seat={seat} parts={parts} mirrored={mirrored} />
  const build = shownBuild(seat, catalog, null)
  const hero = referenceName(catalog, "heroes", seat.hero, text(...UNKNOWN_REFERENCE))
  const nickname = nicknameOf(game, seat)
  const mvp = isMvp(game, seat)
  const lane = laneName(seat.lane, text)
  const team = game.teams[side.teamId]
  const who = nickname ? text(`${nickname} chơi ${hero}`, `${nickname} playing ${hero}`) : hero
  const words = [
    `${lane}: ${who}.`,
    mvp ? "MVP." : "",
    turn ? text(`Chọn ở lượt ${turn}.`, `Picked at turn ${turn}.`) : "",
    loadoutWords(seat, catalog, build, text),
  ]
  return (
    <Popover defaultOpen={open} onOpenChange={(now) => !now && open && onSeen?.()}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="tn-seat"
          data-side={side.side}
          data-kitless={!parts.kit || undefined}
          data-itemless={!parts.items || undefined}
          data-mirrored={mirrored || undefined}
        >
          <span className="sr-only">{words.filter(Boolean).join(" ")}</span>
          <span className="tn-seat-parts" aria-hidden="true">
            <span className="tn-seat-face">
              <ReferenceArt catalog={catalog} kind="heroes" selection={seat.hero} />
              {turn && (
                <Tip label={text(`Chọn ở lượt ${turn}`, `Picked at turn ${turn}`)}>
                  <small className="tn-seat-turn">{turn}</small>
                </Tip>
              )}
              {mvp && <MvpBadge className="tn-seat-mvp" label={text("MVP ván", "Game MVP")} inside />}
            </span>
            <span className="tn-seat-name" data-hero={!nickname || undefined}>
              <span>{nickname ?? hero}</span>
            </span>
            {parts.kit && <SeatKit catalog={catalog} seat={seat} arcana={parts.arcana} />}
            {parts.items && <SeatItems catalog={catalog} build={build} />}
            <i className="tn-seat-more">
              <StreamIcon name="expand" size={12} />
            </i>
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="hub-popover tn-seat-card"
        drawerTitle={[lane, team?.shortName || team?.name].filter(Boolean).join(", ")}
        aria-label={who}
        onOpenAutoFocus={focusCard}
        side="left"
        align="start"
        sideOffset={12}
        collisionPadding={ROOM}
      >
        <LoadoutCard game={game} side={side} seat={seat} build={build} />
      </PopoverContent>
    </Popover>
  )
}
