import { SpellEffects } from "@aov/ui/components/spell-effects"
import { referenceInputPlainText } from "@aov/ui/lib/reference-input-dom"
import { spellChargesText, spellCooldownText, spellEffectLines, spellKeepsCharges } from "@aov/ui/lib/spell-text"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName, warehouseText } from "../../../lib/warehouse-types"
import { WarehouseArtwork } from "../warehouse-artwork"
import { SpellChargePips } from "../warehouse-spells"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-spell.css"

/**
 * The talent of a build, picked as in the game: every talent still in the game as a round button in a ring, the chosen
 * one lit, with what it does under the row.
 */
export function BuildSpell({
  value,
  catalog,
  onChange,
}: {
  value: string | null
  catalog: BuildCatalog
  onChange: (code: string) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const chosen = value ? catalog.spell.get(value) : undefined
  const copy = chosen && warehouseText(chosen.content.translations, locale)

  return (
    <div className="wiki-build-spell">
      <ul className="wiki-build-spell-ring" aria-label={text("Phụ trợ", "Talents")}>
        {catalog.spells.map((entry) => (
          <li key={entry.id}>
            <button
              type="button"
              className="wiki-build-spell-choice"
              aria-pressed={entry.code === value}
              onClick={() => onChange(entry.code)}
            >
              <WarehouseArtwork entry={entry} kind="spells" lit={entry.code === value} />
              <span>{warehouseName(entry, locale)}</span>
            </button>
          </li>
        ))}
      </ul>
      {chosen ? (
        <div className="wiki-build-spell-read" aria-live="polite">
          <WarehouseArtwork entry={chosen} kind="spells" />
          <div>
            <strong>{warehouseName(chosen, locale)}</strong>
            <span className="wiki-build-spell-cooldown">
              <WikiIcon name="clock" size={14} />
              <span className="sr-only">{text("Hồi chiêu", "Cooldown")}</span>
              {spellCooldownText(chosen.content.cooldownSeconds, locale)}
              {/* With charges, the cooldown is only the pause between two casts. */}
              {spellKeepsCharges(chosen.content) && text(" giữa hai lần dùng", " between casts")}
            </span>
            <SpellEffects
              className="wiki-build-spell-effects"
              lines={spellEffectLines(
                referenceInputPlainText(copy?.description || copy?.summary || ""),
                chosen.content,
              )}
              charges={spellChargesText(chosen.content, locale)}
              pips={chosen.content.maxCharges && <SpellChargePips count={chosen.content.maxCharges} />}
            />
          </div>
        </div>
      ) : (
        <p className="wiki-build-spell-none">{text("Chọn một phụ trợ cho build.", "Pick a talent for the build.")}</p>
      )}
    </div>
  )
}
