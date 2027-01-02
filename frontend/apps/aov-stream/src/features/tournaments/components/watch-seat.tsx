import type { Catalog, GameSide, Participant, PublishedGame } from "@aov/community-contracts"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { MvpBadge } from "../../../components/mvp-badge"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { arcanaStones, emblemSet, seatBuild, shownBuild, type OtherItem } from "../../../lib/build-view"
import { loadoutWords } from "../../../lib/build-words"
import { laneName } from "../../../lib/feed-words"
import { present, referenceName, UNKNOWN_REFERENCE } from "../../../lib/tournament-model"
import { ArcanaPeek } from "./arcana-peek"
import { EmblemPeek } from "./emblem-set"
import { focusCard } from "./card-focus"
import { LoadoutCard } from "./loadout-card"
import { isMvp, nicknameOf } from "./loadout-names"
import { ReferenceArt } from "./reference-art"
import "./watch-seat.css"

/** What the card of a seat keeps clear of: the edges of the window and, at its top, the bar of the app. */
const ROOM = { top: 72, right: 12, bottom: 12, left: 12 }

/** What a game recorded of its players, so that every row keeps a place for it, and none where nothing was. */
export type SeatParts = { kit: boolean; arcana: boolean; items: boolean }

/** Places in the row of a player's other items; where more were recorded, the last one counts the rest. */
const OTHER_PLACES = 8

/**
 * Every other item recorded of a player, in a row under the items they ended with, smaller and faded: what was bought
 * for protection, then, greyed, what went into a later item or was sold. What does not fit is counted at its end. The
 * row belongs to the row of the player, whose card shows all of it.
 */
function OtherItems({ catalog, items }: { catalog: Catalog; items: OtherItem[] }) {
  const { text } = useStreamLocale()
  const shown = items.length > OTHER_PLACES ? items.slice(0, OTHER_PLACES - 1) : items
  const rest = items.length - shown.length
  return (
    <span className="tn-seat-others">
      {shown.map((built, index) => (
        <span key={index} data-gone={built.fate === "HELD" ? undefined : ""}>
          <ReferenceArt catalog={catalog} kind="items" selection={built.item} />
        </span>
      ))}
      {rest > 0 && (
        <Tip label={text(`Còn ${rest} món đã ghi, bấm để xem`, `${rest} more recorded items, press to see them`)}>
          <small>+{rest}</small>
        </Tip>
      )}
    </span>
  )
}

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
        {parts.kit && (
          <span className="tn-seat-kit">
            <i />
            <i />
            {parts.arcana && <i />}
          </span>
        )}
        {parts.items && (
          <span className="tn-seat-items">
            <span className="tn-seat-held">
              {Array.from({ length: 6 }, (_, index) => (
                <i key={index} />
              ))}
            </span>
          </span>
        )}
      </span>
    </span>
  )
}

/**
 * One player of a side beside the video, on one row: the hero, with the turn of the draft it was picked at on its
 * corner and the small plate of the game's MVP under its middle; who played it, the spell, the main emblem and the
 * arcana page; the items the build ended with, a faint place for each slot nobody read, and under them every other
 * item recorded. Pointed at, the emblem shows the whole set where more of it is known, and the arcana page its stones.
 * Pressed, the row opens all that is recorded of the player, as the sign beside the name says while it is pointed at.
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
  const { held, others } = seatBuild(build)
  const hero = referenceName(catalog, "heroes", seat.hero, text(...UNKNOWN_REFERENCE))
  const nickname = nicknameOf(game, seat)
  const mvp = isMvp(game, seat)
  const set = emblemSet(seat)
  const main = set?.main[0]
  const stones = arcanaStones(seat, catalog)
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
              {mvp && <MvpBadge className="tn-seat-mvp" label={text("MVP ván", "Game MVP")} compact inside />}
            </span>
            <span className="tn-seat-name" data-hero={!nickname || undefined}>
              <span>{nickname ?? hero}</span>
              <i className="tn-seat-more">
                <StreamIcon name="expand" size={14} />
              </i>
            </span>
            {parts.kit && (
              <span className="tn-seat-kit">
                {present(seat.spell) ? (
                  <ReferenceArt catalog={catalog} kind="spells" selection={seat.spell} />
                ) : (
                  <Tip label={text("Chưa rõ phụ trợ", "Spell not known")}>
                    <i />
                  </Tip>
                )}
                {set?.whole ? (
                  <EmblemPeek catalog={catalog} set={set} />
                ) : main ? (
                  <ReferenceArt catalog={catalog} kind="enchantments" selection={main.selection} />
                ) : (
                  <Tip label={text("Chưa rõ phù hiệu", "Enchantment not known")}>
                    <i />
                  </Tip>
                )}
                {stones.length > 0 ? (
                  <ArcanaPeek catalog={catalog} stones={stones} />
                ) : (
                  parts.arcana && (
                    <Tip label={text("Chưa rõ bảng ngọc", "Arcana not known")}>
                      <i />
                    </Tip>
                  )
                )}
              </span>
            )}
            {parts.items && (
              <span className="tn-seat-items">
                <span className="tn-seat-held">
                  {held.map((built, index) => (
                    <ReferenceArt key={index} catalog={catalog} kind="items" selection={built.item} />
                  ))}
                  {Array.from({ length: build ? build.unread : 6 }, (_, index) => (
                    <i key={`unread-${index}`} />
                  ))}
                </span>
                {others.length > 0 && <OtherItems catalog={catalog} items={others} />}
              </span>
            )}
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
