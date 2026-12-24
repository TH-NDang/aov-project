import { SpellEffects } from "@aov/ui/components/spell-effects"
import { enchantmentUseFacts } from "@aov/ui/lib/enchantment-use"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { itemReaderContent } from "@aov/ui/lib/item-description"
import { referenceInputPlainText } from "@aov/ui/lib/reference-input-dom"
import { spellChargesText, spellCooldownText, spellEffectLines, spellKeepsCharges } from "@aov/ui/lib/spell-text"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName, warehouseText } from "../../../lib/warehouse-types"
import type { WarehouseEnchantment, WarehouseItem, WarehouseSpell } from "../use-item-catalog"
import { WarehouseArtwork } from "../warehouse-artwork"
import { SpellChargePips } from "../warehouse-spells"
import { ItemStats } from "./build-item-facts"
import { PeekCard } from "./build-peek"
import { BuildRichText } from "./build-rich-text"
import type { BuildCatalog } from "./use-build-catalog"

/** Every effect of an item in the game's own words, a paragraph each. */
export function ItemEffects({ entry }: { entry: WarehouseItem }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const reader = itemReaderContent(entry.content, warehouseText(entry.content.translations, locale), locale)
  return reader.passives.map((passive, at) => (
    <p key={at}>
      {passive.name && (
        <b>
          {passive.name}
          {passive.active && ` (${text("kích hoạt", "active")})`}
          {": "}
        </b>
      )}
      <BuildRichText text={passive.text} />
    </p>
  ))
}

/** What an enchantment does, in full. */
export function EnchantmentEffect({ entry }: { entry: WarehouseEnchantment }) {
  const { locale } = useWikiContext()
  const copy = warehouseText(entry.content.translations, locale)
  return (
    <p>
      <BuildRichText text={copy?.description || copy?.summary || ""} />
    </p>
  )
}

/** The talent's cooldown. With charges, it is only the pause between two casts. */
export function SpellCooldown({ entry }: { entry: WarehouseSpell }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  return (
    <>
      {spellCooldownText(entry.content.cooldownSeconds, locale)}
      {spellKeepsCharges(entry.content) && text(" giữa hai lần dùng", " between casts")}
    </>
  )
}

/** What the talent does, one effect a line, in the font of the place it stands in. */
export function SpellLines({ entry }: { entry: WarehouseSpell }) {
  const { locale } = useWikiContext()
  const { content } = entry
  const copy = warehouseText(content.translations, locale)
  return (
    <SpellEffects
      lines={spellEffectLines(referenceInputPlainText(copy?.description || copy?.summary || ""), content)}
      charges={spellChargesText(content, locale)}
      pips={content.maxCharges && <SpellChargePips count={content.maxCharges} />}
    />
  )
}

/** The card of an item: its price, its stats and every effect. */
export function ItemCard({ entry }: { entry: WarehouseItem }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const { price } = entry.content
  return (
    <PeekCard
      art={<WarehouseArtwork entry={entry} kind="items" />}
      name={warehouseName(entry, locale)}
      line={price != null && text(`${formatGameNumber(price)} vàng`, `${formatGameNumber(price)} gold`)}
    >
      <ItemStats entry={entry} />
      <ItemEffects entry={entry} />
    </PeekCard>
  )
}

/** The card of an enchantment: its branch, how it is used and what it does. */
export function EnchantmentCard({
  entry,
  branches,
}: {
  entry: WarehouseEnchantment
  branches: BuildCatalog["branches"]
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const branch = branches.find((candidate) => candidate.code === entry.content.branchCode)
  const written = warehouseText(entry.content.translations, locale)?.description ?? ""
  // Nearly every enchantment works by itself, so only the others say how they are used; nor is a fact told twice.
  const facts = enchantmentUseFacts(entry.content, text).filter((fact) =>
    fact.key === "activation" ? entry.content.activation !== "PASSIVE" : !written.includes(fact.value),
  )
  return (
    <PeekCard
      art={<WarehouseArtwork entry={entry} kind="enchantments" />}
      name={warehouseName(entry, locale)}
      line={branch && warehouseText(branch.translations, locale)?.name}
    >
      <EnchantmentEffect entry={entry} />
      {facts.length > 0 && (
        <dl className="wiki-build-peek-facts">
          {facts.map((fact) => (
            <div key={fact.key}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </PeekCard>
  )
}

/** The card of a talent: its cooldown and what it does. */
export function SpellCard({ entry }: { entry: WarehouseSpell }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  return (
    <PeekCard
      art={<WarehouseArtwork entry={entry} kind="spells" />}
      name={warehouseName(entry, locale)}
      line={
        <>
          {text("Hồi chiêu ", "Cooldown ")}
          <SpellCooldown entry={entry} />
        </>
      }
    >
      <SpellLines entry={entry} />
    </PeekCard>
  )
}
