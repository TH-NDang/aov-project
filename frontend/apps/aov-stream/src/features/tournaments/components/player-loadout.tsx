import type { Catalog, EnchantmentAllocation, Participant } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { emblemSet, goneSteps, type BuildView } from "../../../lib/build-view"
import { present } from "../../../lib/tournament-model"
import { BuildItem } from "./build-item"
import { ReferenceArt } from "./reference-art"
import "./player-loadout.css"

/**
 * The spell of a player and the main enchantment, an empty place standing for the one nobody saw. Where the whole set of
 * emblems is known, the rest of the main branch follows small, and the two secondary emblems a step apart; the arcana
 * page waits in the player's card.
 */
export function LoadoutKit({ catalog, seat }: { catalog: Catalog; seat: Participant }) {
  const { text } = useStreamLocale()
  const set = emblemSet(seat)
  const main = set?.main[0] ?? null
  const small = (entry: EnchantmentAllocation, index: number) => (
    <ReferenceArt
      key={index}
      className="tn-loadout-emblem tn-kit-mini"
      catalog={catalog}
      kind="enchantments"
      selection={entry.selection}
    />
  )
  return (
    <span className="tn-loadout-kit">
      <span className="tn-kit-core">
        {present(seat.spell) ? (
          <ReferenceArt catalog={catalog} kind="spells" selection={seat.spell} />
        ) : (
          <span className="tn-loadout-none" title={text("Chưa rõ phụ trợ", "Spell not known")} />
        )}
        {main ? (
          <ReferenceArt
            className="tn-loadout-emblem"
            catalog={catalog}
            kind="enchantments"
            selection={main.selection}
          />
        ) : (
          <span className="tn-loadout-none" title={text("Chưa rõ phù hiệu", "Enchantment not known")} />
        )}
        {set?.main.slice(1).map(small)}
      </span>
      {!!set?.secondary.length && <span className="tn-kit-core">{set.secondary.map(small)}</span>}
    </span>
  )
}

/**
 * The items a player ended with, the build itself first and what was bought for protection after it, with a faint
 * place for each slot nobody could read. Under them, smaller and faded, the items built on the way that the player no
 * longer held, in the order bought, so a build is never cut at six. A few words stand for items nobody recorded.
 */
export function LoadoutItems({ catalog, build }: { catalog: Catalog; build: BuildView | null }) {
  const { text } = useStreamLocale()
  const { end = [], unread = 0 } = build ?? {}
  const gone = goneSteps(build)
  const held = end.length + unread > 0
  const blank = !(held || gone.length)
  return (
    <span className="tn-build" data-blank={blank || undefined}>
      {held && (
        <span className="tn-build-end">
          {end.map((built, index) => (
            <BuildItem key={index} catalog={catalog} built={built} />
          ))}
          {Array.from({ length: unread }, (_, index) => (
            <span key={`unread-${index}`} className="tn-build-place" title={text("Chưa rõ", "Not known")} />
          ))}
        </span>
      )}
      {gone.length > 0 && (
        <span className="tn-build-gone">
          {gone.map((step, index) => (
            <BuildItem key={index} catalog={catalog} built={step} fate={step.fate} />
          ))}
        </span>
      )}
      {blank && (build ? text("Không có trang bị", "No items") : text("Chưa rõ trang bị", "Items not known"))}
    </span>
  )
}
