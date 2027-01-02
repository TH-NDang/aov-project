import type { GameSide, Participant, PublishedGame } from "@aov/community-contracts"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { MvpBadge } from "../../../components/mvp-badge"
import { StreamIcon } from "../../../components/stream-icon"
import { Tip } from "../../../components/stream-tip"
import { useStreamLocale } from "../../../components/stream-locale"
import { isRecorded, shownBuild, type SeatParts } from "../../../lib/build-view"
import { loadoutWords } from "../../../lib/build-words"
import { laneName } from "../../../lib/feed-words"
import { seatKey } from "../../../lib/shared-moment"
import { referenceName, UNKNOWN_REFERENCE } from "../../../lib/tournament-model"
import { focusCard } from "./card-focus"
import { LoadoutCard } from "./loadout-card"
import { isMvp, nicknameOf, SeatNames } from "./loadout-names"
import { useNamed } from "./use-named"
import { ReferenceArt } from "./reference-art"
import { SeatItems, SeatKit } from "./seat-parts"
import "./loadout-seat.css"

/** What the card of a seat keeps clear of: the edges of the window and, at its top, the bars of the app. */
const ROOM = { top: 116, right: 16, bottom: 16, left: 16 }

/**
 * One player of a lane, as the watch room shows one (watch-seat.tsx): the hero, who played it, the spell, the main
 * emblem, the arcana page and the items. The hero is named by its picture when pointed at, and in the card the seat
 * opens with all that is recorded of the player; the player's name is a link of its own where there is room to press it
 * apart. The card of a player whose build the address names stands open as the page comes in. `at` is the second of the
 * game whose inventory is shown instead of the build.
 */
export function LoadoutSeat({
  game,
  side,
  seat,
  slot,
  parts,
  board,
  told,
  at,
  turn = null,
}: {
  game: PublishedGame
  side: GameSide
  seat: Participant | undefined
  slot: "a" | "b"
  parts: SeatParts
  /** The two sides stand above each other, a column for each lane. */
  board: boolean
  /** The head of the side says that none of its players is known. */
  told: boolean
  at: number | null
  /** The turn of the draft the hero was picked at, where the order is known. */
  turn?: number | null
}) {
  const { text } = useStreamLocale()
  const wide = usePageLayout() === "wide"
  const named = useNamed(game)
  const place = {
    "data-slot": slot,
    "data-itemless": !parts.items || undefined,
    "data-kitless": !parts.kit || undefined,
    "data-board": board || undefined,
    // Both heroes of a lane meet at it, so the seat on the left is the mirrored one.
    "data-mirrored": (slot === "a" && !board) || undefined,
  }
  if (!seat) return <div className="tn-loadout-seat" {...place} />
  const { catalog } = game
  const build = shownBuild(seat, catalog, at)
  const hero = referenceName(catalog, "heroes", seat.hero, text(...UNKNOWN_REFERENCE))
  const nickname = nicknameOf(game, seat)
  const who = nickname
    ? text(`${nickname} chơi ${hero}`, `${nickname} playing ${hero}`)
    : told
      ? hero
      : text(`${hero}, chưa rõ tuyển thủ`, `${hero}, player not known`)
  const mvp = isMvp(game, seat)
  const team = game.teams[side.teamId]
  const open = !!named.player && seatKey({ side, seat }) === named.player
  const face = (
    <>
      <span className="tn-loadout-art">
        <span aria-hidden="true">
          <ReferenceArt catalog={catalog} kind="heroes" selection={seat.hero} />
        </span>
        {mvp && <MvpBadge className="tn-loadout-star" label={text("MVP ván", "Game MVP")} inside />}
        {turn && (
          <Tip label={text(`Chọn ở lượt ${turn}`, `Picked at turn ${turn}`)}>
            <small className="tn-loadout-turn" aria-hidden="true">
              {turn}
            </small>
          </Tip>
        )}
      </span>
      {parts.kit && <SeatKit catalog={catalog} seat={seat} arcana={parts.arcana} />}
      {parts.items && <SeatItems catalog={catalog} build={build} />}
    </>
  )
  return (
    <div className="tn-loadout-seat" {...place} data-side={side.side}>
      {!wide || isRecorded(seat, catalog) || build ? (
        <Popover defaultOpen={open} onOpenChange={(now) => !now && open && named.forget()}>
          <PopoverTrigger asChild>
            <button type="button" className="tn-loadout-open">
              <span className="sr-only">
                {[
                  mvp ? `${who}, MVP.` : `${who}.`,
                  turn ? text(`Chọn ở lượt ${turn}.`, `Picked at turn ${turn}.`) : "",
                  loadoutWords(seat, catalog, build, text),
                ]
                  .filter(Boolean)
                  .join(" ")}
              </span>
              <span className="tn-loadout-parts" aria-hidden="true">
                {face}
                <i className="tn-loadout-more">
                  <StreamIcon name="expand" size={12} />
                </i>
              </span>
            </button>
          </PopoverTrigger>
          <PopoverContent
            className="hub-popover tn-loadout-panel"
            drawerTitle={[laneName(seat.lane, text), team?.shortName || team?.name].filter(Boolean).join(", ")}
            aria-label={who}
            onOpenAutoFocus={focusCard}
            side={slot === "a" ? "right" : "left"}
            align="start"
            sideOffset={14}
            collisionPadding={ROOM}
          >
            <LoadoutCard game={game} side={side} seat={seat} build={build} />
          </PopoverContent>
        </Popover>
      ) : (
        <div className="tn-loadout-open">{face}</div>
      )}
      {/* The button has said the names already where they are no links. */}
      <div className="tn-loadout-who" aria-hidden={!wide || undefined}>
        <SeatNames game={game} seat={seat} linked={wide} told={told} withHero={false} />
      </div>
    </div>
  )
}
