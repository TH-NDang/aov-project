import type { GameSide, Participant, PublishedGame } from "@aov/community-contracts"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { MvpBadge } from "../../../components/mvp-badge"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { arcanaStones, emblemSet, shownBuild } from "../../../lib/build-view"
import { loadoutWords } from "../../../lib/build-words"
import { laneName } from "../../../lib/feed-words"
import { present, referenceName, UNKNOWN_REFERENCE } from "../../../lib/tournament-model"
import { ArcanaPeek } from "./arcana-wheel"
import { EmblemPeek } from "./emblem-set"
import { LoadoutCard } from "./loadout-card"
import { isMvp, nicknameOf } from "./loadout-names"
import { ReferenceArt } from "./reference-art"
import "./watch-seat.css"

/** What the card of a seat keeps clear of: the edges of the window and, at its top, the bar of the app. */
const ROOM = { top: 72, right: 12, bottom: 12, left: 12 }

/** What a game recorded of its players, so that every row keeps a place for it, and none where nothing was. */
export type SeatParts = { kit: boolean; arcana: boolean; items: boolean }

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
            {parts.arcana && <i data-arcana="" />}
          </span>
        )}
        {parts.items && (
          <span className="tn-seat-items">
            {Array.from({ length: 6 }, (_, index) => (
              <i key={index} />
            ))}
          </span>
        )}
      </span>
    </span>
  )
}

/**
 * One player of a side beside the video, on one row: the hero, with the turn of the draft it was picked at, who played
 * it, the spell, the main emblem, the arcana page and the plate of the game's MVP, and the items the player ended with,
 * a faint place for each slot nobody read. Pointed at, the emblem shows the whole set where more of it is known, and
 * the arcana page its stones. Pressed, the row opens all that is recorded of the player.
 */
export function WatchSeat({
  game,
  side,
  seat,
  turn,
  parts,
  mirrored,
}: {
  game: PublishedGame
  side: GameSide
  seat: Participant
  turn: number | null
  parts: SeatParts
  /** Whether it stands in the column on the right, which faces the one on the left. */
  mirrored: boolean
}) {
  const { text } = useStreamLocale()
  const { catalog } = game
  if (game.drafting && !present(seat.hero))
    return <OpenSeat game={game} side={side} seat={seat} parts={parts} mirrored={mirrored} />
  const build = shownBuild(seat, catalog, null)
  const hero = referenceName(catalog, "heroes", seat.hero, text(...UNKNOWN_REFERENCE))
  const nickname = nicknameOf(game, seat)
  const mvp = isMvp(game, seat)
  const set = emblemSet(seat)
  const main = set?.main[0]
  const stones = arcanaStones(seat, catalog)
  const lane = laneName(seat.lane, text)
  const team = game.teams[side.teamId]
  const who = nickname ? text(`${nickname} chơi ${hero}`, `${nickname} playing ${hero}`) : hero
  // The plate of the MVP follows the spell and the emblem, or the name where the game recorded neither.
  const plate = <MvpBadge className="tn-seat-mvp" label={text("MVP ván", "Game MVP")} />
  const words = [
    `${lane}: ${who}.`,
    mvp ? "MVP." : "",
    turn ? text(`Chọn ở lượt ${turn}.`, `Picked at turn ${turn}.`) : "",
    loadoutWords(seat, catalog, build, text),
  ]
  return (
    <Popover>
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
            </span>
            <span className="tn-seat-name" data-hero={!nickname || undefined}>
              <span>{nickname ?? hero}</span>
              {mvp && !parts.kit && plate}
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
                      <i data-arcana="" />
                    </Tip>
                  )
                )}
                {mvp && plate}
              </span>
            )}
            {parts.items && (
              <span className="tn-seat-items">
                {build?.end.map((built, index) => (
                  <ReferenceArt key={index} catalog={catalog} kind="items" selection={built.item} />
                ))}
                {Array.from({ length: build ? build.unread : 6 }, (_, index) => (
                  <i key={`unread-${index}`} />
                ))}
              </span>
            )}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="hub-popover tn-seat-card"
        drawerTitle={[lane, team?.shortName || team?.name].filter(Boolean).join(", ")}
        aria-label={who}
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
