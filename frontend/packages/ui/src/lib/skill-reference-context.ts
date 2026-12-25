import { localeText } from "./locale-text.ts"
import { referenceTranslation, validSkillReference, type EntityReference } from "./entity-rich-text"

/** The words that place a skill reference: its hero, and which of the hero's skills it is. */
export function skillReferenceContext(entity: EntityReference, locale: string, fallbackLocale = "vi-VN") {
  if (entity.kind !== "skill" || !validSkillReference(entity)) return undefined
  const text = localeText(locale)
  const owner = referenceTranslation(entity.owner!, locale, fallbackLocale)
  const slot =
    Number.isInteger(entity.sourceSlot) && entity.sourceSlot! >= 0
      ? entity.sourceSlot === 0
        ? text("Nội tại", "Passive")
        : text(`Chiêu ${entity.sourceSlot}`, `Ability ${entity.sourceSlot}`)
      : undefined
  const variant =
    Number.isInteger(entity.variantNo) && entity.variantNo! > 0
      ? text(`Biến thể ${entity.variantNo}`, `Form ${entity.variantNo}`)
      : undefined
  return {
    ownerName: owner?.name ?? entity.heroId!,
    ownerLocale: owner?.locale,
    detail: [slot, typeof entity.formKey === "string" && entity.formKey ? entity.formKey : variant]
      .filter(Boolean)
      .join(", "),
  }
}
