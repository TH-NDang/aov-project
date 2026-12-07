import type { Catalog, EnchantmentAllocation } from "@aov/community-contracts"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { useStreamLocale } from "../../../components/stream-locale"
import type { EmblemSet } from "../../../lib/build-view"
import { referenceName, UNKNOWN_REFERENCE } from "../../../lib/tournament-model"
import { CardArrow } from "./card-arrow"
import { ReferenceArt } from "./reference-art"
import "./emblem-set.css"

/** The corners around the main emblem: its branch above, tier II then tier I, the two secondary places below. */
const CORNERS = ["upper-start", "upper-end", "lower-start", "lower-end"] as const

/**
 * A player's emblems as the broadcast lays them out: the main one large in the middle, the rest of its branch at its
 * upper corners and the two secondary ones at its lower corners. A corner nobody saw stays faint; a set of which only
 * the main emblem is known is that one alone. Each emblem names itself when pointed at, unless `peek` is false.
 */
export function EmblemCluster({ catalog, set, peek = true }: { catalog: Catalog; set: EmblemSet; peek?: boolean }) {
  const [main, ...rest] = set.main
  const corners: (EnchantmentAllocation | undefined)[] = [rest[0], rest[1], set.secondary[0], set.secondary[1]]
  return (
    <span className="tn-emblems" data-whole={set.whole || undefined}>
      <span className="tn-emblems-at" data-place="main">
        {main ? (
          <ReferenceArt
            className="tn-emblems-art"
            catalog={catalog}
            kind="enchantments"
            selection={main.selection}
            peek={peek}
          />
        ) : (
          <span className="tn-emblems-none" />
        )}
      </span>
      {set.whole &&
        CORNERS.map((place, index) => {
          const entry = corners[index]
          return (
            <span key={place} className="tn-emblems-at" data-place={place}>
              {entry ? (
                <ReferenceArt
                  className="tn-emblems-art"
                  catalog={catalog}
                  kind="enchantments"
                  selection={entry.selection}
                  peek={peek}
                />
              ) : (
                <span className="tn-emblems-none" />
              )}
            </span>
          )
        })}
    </span>
  )
}

/** The emblems of one branch in the card of a set, each with its name; the main emblem stands out. */
function EmblemLines({
  catalog,
  entries,
  main,
}: {
  catalog: Catalog
  entries: EnchantmentAllocation[]
  main: boolean
}) {
  const { text } = useStreamLocale()
  return (
    <ul>
      {entries.map((entry, index) => (
        <li key={index} data-main={(main && index === 0) || undefined}>
          <ReferenceArt catalog={catalog} kind="enchantments" selection={entry.selection} peek={false} />
          <span>{referenceName(catalog, "enchantments", entry.selection, text(...UNKNOWN_REFERENCE))}</span>
        </li>
      ))}
    </ul>
  )
}

/**
 * A player's main emblem that, pointed at, shows the whole set: laid out large as the broadcast does, beside it the
 * name of each emblem, the main branch first. The card's point is towards the emblem, which is ringed while the card
 * stands. A finger presses through it to the seat that holds it, whose card has the set too.
 */
export function EmblemPeek({ catalog, set }: { catalog: Catalog; set: EmblemSet }) {
  const { text } = useStreamLocale()
  const [main] = set.main
  return (
    <HoverCard openDelay={240} closeDelay={140}>
      <HoverCardTrigger asChild>
        <span className="tn-emblem-peek">
          {main ? (
            <ReferenceArt catalog={catalog} kind="enchantments" selection={main.selection} peek={false} />
          ) : (
            <span className="tn-emblems-none" />
          )}
        </span>
      </HoverCardTrigger>
      {/* Drawn elsewhere on the page, the card still belongs to the seat: a press on it is no press on the seat. */}
      <HoverCardContent
        side="top"
        align="center"
        sideOffset={10}
        collisionPadding={12}
        className="hub-popover tn-emblem-popup"
        onClick={(event) => event.stopPropagation()}
      >
        <CardArrow />
        <EmblemCluster catalog={catalog} set={set} peek={false} />
        <div>
          <small>{text("Phù hiệu", "Enchantments")}</small>
          {set.main.length > 0 && <EmblemLines catalog={catalog} entries={set.main} main />}
          {set.secondary.length > 0 && (
            <>
              <small>{text("Nhánh phụ", "Secondary")}</small>
              <EmblemLines catalog={catalog} entries={set.secondary} main={false} />
            </>
          )}
        </div>
      </HoverCardContent>
    </HoverCard>
  )
}
