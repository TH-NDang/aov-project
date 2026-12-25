import type { WarehouseContents, WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { publishOwn, standing, type SavedTo } from "@/lib/version-writes"
import type { PublicationOverview } from "@/features/publishing/api/publication-overview"
import { writeHero, type HeroWrites } from "@/features/publishing/api/write-hero"
import type { createWarehouseApi } from "@/features/warehouse/api/warehouse-api"
import type { createReferenceSettingsApi } from "@/features/terminology/settings-api"
import { isHeroArea, type OwnerTexts } from "./typed-texts"
import { armoryContent, heroSections, termSettings } from "./written-content"

export interface TextStores {
  heroes: HeroWrites
  armory: Pick<ReturnType<typeof createWarehouseApi>, "revisions" | "read" | "fork" | "save" | "publish" | "discard">
  terms: ReturnType<typeof createReferenceSettingsApi>
}

const ARMORY_KINDS: Partial<Record<OwnerTexts["area"], WarehouseKind>> = {
  ITEM: "items",
  ARCANA: "arcana",
  ENCHANTMENT: "enchantments",
  SPELL: "spells",
}
const NOTE = "Thêm bản dịch"

async function saveArmory<K extends WarehouseKind>(
  api: TextStores["armory"],
  kind: K,
  { ownerId, texts }: OwnerTexts,
  patches: PublicationOverview,
): Promise<SavedTo> {
  const { published, draft: open } = standing(await api.revisions(kind, ownerId), patches)
  const standingEntry = await api.read(kind, ownerId, (open ?? published).id)
  const content = armoryContent<WarehouseContents[K]>(standingEntry.content, texts)
  if (open) {
    await api.save(kind, standingEntry, content, open.effectiveFromPatchVariantId)
    return "draft"
  }
  let entry = await api.fork(kind, standingEntry, "TRANSLATION_UPDATE")
  await publishOwn(
    async () => {
      entry = await api.save(kind, entry, content, entry.revision.effectiveFromPatchVariantId)
      await api.publish(kind, entry)
    },
    () => api.discard(kind, entry),
  )
  return "published"
}

async function saveTerms(api: TextStores["terms"], { texts }: OwnerTexts): Promise<SavedTo> {
  const { settings, version } = await api.load()
  await api.save(termSettings(settings, texts), version)
  return "published"
}

/** Saves the texts of one owner as a version of its own that says only words changed. */
export function saveTexts(stores: TextStores, owner: OwnerTexts, patches: PublicationOverview): Promise<SavedTo> {
  if (owner.area === "TERM") return saveTerms(stores.terms, owner)
  if (isHeroArea(owner.area))
    return writeHero(stores.heroes, owner.ownerId, { cause: "TRANSLATION", note: NOTE, patches }, (content) =>
      heroSections(content, owner.texts),
    )
  return saveArmory(stores.armory, ARMORY_KINDS[owner.area]!, owner, patches)
}
