import type { MediaRole } from "@/lib/hero-types"
import type { CharacterImageEntry, CharacterImageGroup } from "../api/character-image-api"
import { imageRoles, ownerImageRoles } from "./character-image-viewer-data"

/** The main image of one role and the other images collected for it. */
export interface ImageSlot {
  role: MediaRole
  main: CharacterImageEntry
  extras: CharacterImageEntry[]
}

export interface OwnerImages {
  ownerType: "HERO" | "SKIN"
  skinKey: string | null
  name: string
  rarityCode: string | null
  slots: Partial<Record<MediaRole, ImageSlot>>
}

/** One hero with every image role at once: head, portrait and cover of the hero, portrait and cover of each skin. */
export interface HeroImageRow {
  group: CharacterImageGroup
  hero: OwnerImages
  skins: OwnerImages[]
  /** Main images not chosen yet, over the hero and all its skins. */
  missing: number
  /** Images collected beside the main ones, over the hero and all its skins. */
  extras: number
}

const ownerKey = (entry: Pick<CharacterImageEntry, "ownerType" | "skinKey">) =>
  `${entry.ownerType}:${entry.skinKey ?? ""}`

function slotOf(
  entries: readonly CharacterImageEntry[],
  owner: Pick<OwnerImages, "ownerType" | "skinKey" | "name" | "rarityCode">,
  role: MediaRole,
): ImageSlot {
  const own = entries.filter((entry) => ownerKey(entry) === ownerKey(owner))
  return {
    role,
    main: own.find((entry) => entry.main) ?? { ...owner, assetId: null, label: null, main: true },
    extras: own.filter((entry) => !entry.main && entry.assetId),
  }
}

/**
 * Joins the answers of the three image roles into one row per hero. The service pages heroes the same way for every
 * role, so the three answers of one page hold the same heroes in the same order; the portrait answer leads.
 */
export function heroImageRows(byRole: Record<MediaRole, readonly CharacterImageGroup[]>): HeroImageRow[] {
  const find = (role: MediaRole, heroId: string) => byRole[role].find((group) => group.heroId === heroId)
  return byRole.PORTRAIT.map((group) => {
    const entries = Object.fromEntries(
      imageRoles.map((role) => [role, find(role, group.heroId)?.entries ?? []]),
    ) as Record<MediaRole, CharacterImageEntry[]>
    const heroOwner = { ownerType: "HERO" as const, skinKey: null, name: group.name, rarityCode: null }
    const hero: OwnerImages = {
      ...heroOwner,
      slots: Object.fromEntries(imageRoles.map((role) => [role, slotOf(entries[role], heroOwner, role)])),
    }
    const skinEntries = [...entries.PORTRAIT, ...entries.SPLASH].filter((entry) => entry.ownerType === "SKIN")
    const skinOwners = new Map<string, Pick<OwnerImages, "ownerType" | "skinKey" | "name" | "rarityCode">>()
    for (const entry of skinEntries)
      if (entry.skinKey && !skinOwners.has(entry.skinKey))
        skinOwners.set(entry.skinKey, {
          ownerType: "SKIN",
          skinKey: entry.skinKey,
          name: entry.name,
          rarityCode: entry.rarityCode,
        })
    // A skin head is no longer managed; one stored earlier stays in the data and is reported as image usage.
    const skins = [...skinOwners.values()].map((owner): OwnerImages => ({
      ...owner,
      slots: Object.fromEntries(ownerImageRoles("SKIN").map((role) => [role, slotOf(entries[role], owner, role)])),
    }))
    const slots = [hero, ...skins].flatMap((owner) => Object.values(owner.slots))
    return {
      group,
      hero,
      skins,
      missing: slots.filter((slot) => !slot.main.assetId).length,
      extras: slots.reduce((sum, slot) => sum + slot.extras.length, 0),
    }
  })
}
