import { formatGameNumber } from "@aov/ui/lib/game-number"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName } from "../../../lib/warehouse-types"
import type { WarehouseEnchantment, WarehouseItem } from "../use-item-catalog"
import { WarehouseArtwork } from "../warehouse-artwork"
import { effectsOnce, enchantmentEffect, itemEffects, type BuildEffect, type EffectUse } from "./build-effect-lines"
import type { PeekProps } from "./build-peek"
import { BuildRichText } from "./build-rich-text"
import "./build-effects.css"

const USES: readonly { use: EffectUse; name: readonly [string, string] }[] = [
  { use: "ACTIVE", name: ["Kích hoạt", "Active effects"] },
  { use: "TALENT_UPGRADE", name: ["Đổi phụ trợ", "Talent upgrade"] },
  { use: "PASSIVE", name: ["Bị động", "Passives"] },
]

type Bringer = WarehouseItem | WarehouseEnchantment

const secondsOf = (effect: BuildEffect) => effect.seconds.map((value) => formatGameNumber(value)).join("–")

/**
 * What the pieces of one part do beyond their stats: the effects the player presses, then the ones that work by
 * themselves, each beside the picture of what brings it. An effect several items share works once, so it is told once.
 */
export function PartEffects({
  entries,
  peek,
}: {
  entries: readonly Bringer[]
  /** What opens the card of a piece. */
  peek: (piece: string) => PeekProps
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const lines = effectsOnce<Bringer>(
    entries.flatMap((entry) =>
      (entry.kind === "items" ? itemEffects(entry, locale) : [enchantmentEffect(entry, locale)]).map((effect) => ({
        ...effect,
        from: [entry],
      })),
    ),
  )
  return USES.map(({ use, name }) => {
    const own = lines.filter((effect) => effect.use === use)
    return (
      own.length > 0 && (
        <div key={use} className="wiki-build-effects">
          <h4>{text(...name)}</h4>
          <ul>
            {own.map((effect) => (
              <li key={`${effect.from[0]!.id}|${effect.name}|${effect.text}`}>
                <div>
                  {effect.from.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      aria-label={warehouseName(entry, locale)}
                      {...peek(entry.code)}
                    >
                      <WarehouseArtwork entry={entry} kind={entry.kind} />
                    </button>
                  ))}
                </div>
                <p>
                  <b>{effect.name ?? warehouseName(effect.from[0]!, locale)}</b>
                  {effect.seconds.length > 0 && (
                    <small>
                      <span className="sr-only">{text("Hồi chiêu", "Cooldown")} </span>
                      {text(`${secondsOf(effect)} giây`, `${secondsOf(effect)} s`)}
                    </small>
                  )}
                  <span>
                    <BuildRichText text={effect.text} />
                  </span>
                </p>
              </li>
            ))}
          </ul>
        </div>
      )
    )
  })
}
