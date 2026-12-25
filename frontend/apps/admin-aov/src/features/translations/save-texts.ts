import type { ModeTranslations } from "@aov/ui/lib/game-mode"
import type { WarehouseContents, WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { publishOwn, standing, type SavedTo } from "@/lib/version-writes"
import type { PublicationOverview } from "@/features/publishing/api/publication-overview"
import { writeHero, type HeroWrites } from "@/features/publishing/api/write-hero"
import type { gameModeApi, RevisionCalls, Versioned } from "@/features/game-modes/game-mode-api"
import type { createWarehouseApi } from "@/features/warehouse/api/warehouse-api"
import type { createReferenceSettingsApi } from "@/features/terminology/settings-api"
import { modeDocument } from "./translation-model"
import { isHeroArea, type OwnerTexts } from "./typed-texts"
import { armoryContent, heroSections, modeContent, termSettings } from "./written-content"

export interface TextStores {
  heroes: HeroWrites
  armory: Pick<ReturnType<typeof createWarehouseApi>, "revisions" | "read" | "fork" | "save" | "publish" | "discard">
  terms: ReturnType<typeof createReferenceSettingsApi>
  modes: Pick<typeof gameModeApi, "current" | "modeRevisions" | "guide" | "guideRevisions" | "map" | "mapRevisions">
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

/** Saves into the open draft of a mode, its guide or its map, else as a version of its own. */
async function saveInMode<C extends { translations?: ModeTranslations }, V extends Versioned<C>>(
  now: V,
  calls: RevisionCalls<C, V>,
  texts: OwnerTexts["texts"],
): Promise<SavedTo> {
  const content = modeContent(now.content, texts)
  if (now.revision.state === "DRAFT") {
    await calls.update(now.revision.id, now.revision.version, content, now.revision.changeNote ?? undefined)
    return "draft"
  }
  let { revision } = await calls.createDraft(NOTE)
  await publishOwn(
    async () => {
      revision = (await calls.update(revision.id, revision.version, content, NOTE)).revision
      await calls.publish(revision.id, revision.version, NOTE)
    },
    () => calls.discard(revision.id, revision.version),
  )
  return "published"
}

async function saveMode(api: TextStores["modes"], { ownerId, texts }: OwnerTexts): Promise<SavedTo> {
  switch (modeDocument(texts[0]!.entry)) {
    case "mode":
      return saveInMode(await api.current(ownerId), api.modeRevisions(ownerId), texts)
    case "auto-chess":
      return saveInMode(await api.guide(ownerId), api.guideRevisions(ownerId), texts)
    case "map":
      return saveInMode(await api.map(ownerId), api.mapRevisions(ownerId), texts)
  }
}

async function saveTerms(api: TextStores["terms"], { texts }: OwnerTexts): Promise<SavedTo> {
  const { settings, version } = await api.load()
  await api.save(termSettings(settings, texts), version)
  return "published"
}

/** Saves the texts of one owner as a version of its own that says only words changed. */
export function saveTexts(stores: TextStores, owner: OwnerTexts, patches: PublicationOverview): Promise<SavedTo> {
  if (owner.area === "TERM") return saveTerms(stores.terms, owner)
  if (owner.area === "GAME_MODE") return saveMode(stores.modes, owner)
  if (isHeroArea(owner.area))
    return writeHero(stores.heroes, owner.ownerId, { cause: "TRANSLATION", note: NOTE, patches }, (content) =>
      heroSections(content, owner.texts),
    )
  return saveArmory(stores.armory, ARMORY_KINDS[owner.area]!, owner, patches)
}
