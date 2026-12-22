import { referenceTranslation, validSkillReference, type EntityReference } from "./entity-rich-text"

/** The words that place a skill reference: its hero, and which of the hero's skills it is. */
export function skillReferenceContext(entity: EntityReference, locale: string, fallbackLocale = "vi-VN") {
  if (entity.kind !== "skill" || !validSkillReference(entity)) return undefined
  const english = locale.startsWith("en")
  const owner = referenceTranslation(entity.owner!, locale, fallbackLocale)
  const slot =
    Number.isInteger(entity.sourceSlot) && entity.sourceSlot! >= 0
      ? entity.sourceSlot === 0
        ? english
          ? "Passive"
          : "Nội tại"
        : english
          ? `Ability ${entity.sourceSlot}`
          : `Chiêu ${entity.sourceSlot}`
      : undefined
  const variant =
    Number.isInteger(entity.variantNo) && entity.variantNo! > 0
      ? english
        ? `Form ${entity.variantNo}`
        : `Biến thể ${entity.variantNo}`
      : undefined
  return {
    ownerName: owner?.name ?? entity.heroId!,
    ownerLocale: owner?.locale,
    detail: [slot, typeof entity.formKey === "string" && entity.formKey ? entity.formKey : variant]
      .filter(Boolean)
      .join(", "),
  }
}
