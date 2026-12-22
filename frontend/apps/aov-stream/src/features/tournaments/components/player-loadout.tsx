import type { Catalog, Participant } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { arcanaStones, emblemSet, goneSteps, type BuildView } from "../../../lib/build-view"
import { present } from "../../../lib/tournament-model"
import { ArcanaPeek } from "./arcana-peek"
import { BuildItem } from "./build-item"
import { EmblemCluster } from "./emblem-set"
import { ReferenceArt } from "./reference-art"
import { Tip } from "../../../components/stream-tip"
import "./player-loadout.css"

/**
 * The spell of a player and the emblems as the broadcast lays them out, the main one large in the middle; an empty
 * place stands for what nobody saw. Where the arcana page is known, its level ring follows and shows the page when
 * pointed at.
 */
export function LoadoutKit({ catalog, seat }: { catalog: Catalog; seat: Participant }) {
  const { text } = useStreamLocale()
  const set = emblemSet(seat)
  const stones = arcanaStones(seat, catalog)
  return (
    <span className="tn-loadout-kit">
      {present(seat.spell) ? (
        <ReferenceArt className="tn-loadout-spell" catalog={catalog} kind="spells" selection={seat.spell} />
      ) : (
        <Tip label={text("Chưa rõ phụ trợ", "Spell not known")}>
          <span className="tn-loadout-none" />
        </Tip>
      )}
      {set ? (
        <EmblemCluster catalog={catalog} set={set} />
      ) : (
        <Tip label={text("Chưa rõ phù hiệu", "Enchantment not known")}>
          <span className="tn-loadout-none" />
        </Tip>
      )}
      {stones.length > 0 && <ArcanaPeek catalog={catalog} stones={stones} />}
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
            <Tip key={`unread-${index}`} label={text("Chưa rõ", "Not known")}>
              <span className="tn-build-place" />
            </Tip>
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
