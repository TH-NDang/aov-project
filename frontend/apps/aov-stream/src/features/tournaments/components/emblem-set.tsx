import type { Catalog, EnchantmentAllocation } from "@aov/community-contracts"
import type { EmblemSet } from "../../../lib/build-view"
import { ReferenceArt } from "./reference-art"
import "./emblem-set.css"

/** The corners around the main emblem: its branch above, tier II then tier I, the two secondary places below. */
const CORNERS = ["upper-start", "upper-end", "lower-start", "lower-end"] as const

/**
 * A player's emblems as the broadcast lays them out: the main one large in the middle, the rest of its branch at its
 * upper corners and the two secondary ones at its lower corners. A corner nobody saw stays faint; a set of which only
 * the main emblem is known is that one alone. Each emblem names itself when pointed at.
 */
export function EmblemCluster({ catalog, set }: { catalog: Catalog; set: EmblemSet }) {
  const [main, ...rest] = set.main
  const corners: (EnchantmentAllocation | undefined)[] = [rest[0], rest[1], set.secondary[0], set.secondary[1]]
  return (
    <span className="tn-emblems" data-whole={set.whole || undefined}>
      <span className="tn-emblems-at" data-place="main">
        {main ? (
          <ReferenceArt className="tn-emblems-art" catalog={catalog} kind="enchantments" selection={main.selection} />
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
