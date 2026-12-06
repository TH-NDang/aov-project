import type { Catalog, EnchantmentAllocation } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import type { EmblemSet } from "../../../lib/build-view"
import { referenceName, UNKNOWN_REFERENCE } from "../../../lib/tournament-model"
import { ReferenceArt } from "./reference-art"
import "./emblem-set.css"

const TIERS = ["", "I", "II", "III"]

/** One emblem with its name and its tier; the one the set is named by is drawn larger. */
function Emblem({ catalog, entry, main }: { catalog: Catalog; entry: EnchantmentAllocation; main: boolean }) {
  const { text } = useStreamLocale()
  return (
    <li data-main={main || undefined}>
      <ReferenceArt className="tn-emblem-art" catalog={catalog} kind="enchantments" selection={entry.selection} />
      <b>{referenceName(catalog, "enchantments", entry.selection, text(...UNKNOWN_REFERENCE))}</b>
      <small aria-label={text(`cấp ${entry.tier}`, `tier ${entry.tier}`)}>{TIERS[entry.tier] ?? entry.tier}</small>
    </li>
  )
}

/**
 * A player's emblems as the game lays them out: the main branch from its highest tier down, beside it the two
 * secondary places. A set of which only the main emblem is known is that one line.
 */
export function EmblemSetList({ catalog, set }: { catalog: Catalog; set: EmblemSet }) {
  const { text } = useStreamLocale()
  const branches = [
    { label: text("Nhánh chính", "Main branch"), entries: set.main, primary: true },
    { label: text("Nhánh phụ", "Secondary"), entries: set.secondary, primary: false },
  ].filter((branch) => branch.entries.length > 0)
  return (
    <div className="tn-emblem-set" data-whole={set.whole || undefined}>
      {branches.map((branch) => (
        <div key={branch.label}>
          {set.whole && <small>{branch.label}</small>}
          <ul>
            {branch.entries.map((entry, index) => (
              <Emblem key={index} catalog={catalog} entry={entry} main={branch.primary && index === 0} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
