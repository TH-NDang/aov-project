import type { Catalog, Participant } from "@aov/community-contracts"
import { BUILD_ITEM_SLOTS } from "@aov/ui/lib/build-items"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { arcanaStones, emblemSet, seatBuild, type BuildView, type OtherItem } from "../../../lib/build-view"
import { present } from "../../../lib/tournament-model"
import { ArcanaPeek } from "./arcana-peek"
import { EmblemPeek } from "./emblem-set"
import { ReferenceArt } from "./reference-art"
import "./seat-parts.css"

/** Places in the row of a player's other items; where more were recorded, the last one counts the rest. */
const OTHER_PLACES = 8

/** The places of a kit still to come, while the game is being drafted. */
export function OpenKit({ arcana }: { arcana: boolean }) {
  return (
    <span className="tn-seat-kit">
      <i />
      <i />
      {arcana && <i />}
    </span>
  )
}

/**
 * The spell of a player, the main emblem and the arcana page, all of one size, with a faint place for what nobody saw.
 * Pointed at, the emblem shows the whole set where more of it is known, and the arcana page its stones. `arcana` keeps
 * a place for the page where another player of the game has one.
 */
export function SeatKit({ catalog, seat, arcana }: { catalog: Catalog; seat: Participant; arcana: boolean }) {
  const { text } = useStreamLocale()
  const set = emblemSet(seat)
  const main = set?.main[0]
  const stones = arcanaStones(seat, catalog)
  return (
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
        arcana && (
          <Tip label={text("Chưa rõ bảng ngọc", "Arcana not known")}>
            <i />
          </Tip>
        )
      )}
    </span>
  )
}

/**
 * Every other item recorded of a player, in a row under the items they ended with, smaller and all of one grey: what
 * was bought for protection, then what went into a later item or was sold. What does not fit is counted at its end. The
 * row belongs to the seat of the player, whose card shows all of it and says what became of each.
 */
function OtherItems({ catalog, items }: { catalog: Catalog; items: OtherItem[] }) {
  const { text } = useStreamLocale()
  const shown = items.length > OTHER_PLACES ? items.slice(0, OTHER_PLACES - 1) : items
  const rest = items.length - shown.length
  return (
    <span className="tn-seat-others">
      {shown.map((built, index) => (
        <span key={index}>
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
 * The items a build ended with, always in six places so that the rows of all players line up, one without an item
 * faint; under them every other item recorded. A place nobody read says so when pointed at.
 */
export function SeatItems({ catalog, build }: { catalog: Catalog; build: BuildView | null }) {
  const { text } = useStreamLocale()
  const { held, others } = seatBuild(build)
  const unread = build?.unread ?? BUILD_ITEM_SLOTS
  return (
    <span className="tn-seat-items">
      <span className="tn-seat-held">
        {held.map((built, index) => (
          <ReferenceArt key={index} catalog={catalog} kind="items" selection={built.item} />
        ))}
        {Array.from({ length: Math.max(0, BUILD_ITEM_SLOTS - held.length) }, (_, index) => (
          <Tip key={`empty-${index}`} label={index < unread ? text("Chưa rõ trang bị", "Item not known") : undefined}>
            <i />
          </Tip>
        ))}
      </span>
      {others.length > 0 && <OtherItems catalog={catalog} items={others} />}
    </span>
  )
}
