import { createPublishingApi, type Request } from "@/lib/api/publishing-api"
import type { Bindings, ImageOption, MediaRole, PageSlice, Preview, Revision, Skins } from "@/lib/hero-types"
import type { components } from "../../publishing/generated/hero-api"
import { heroImageRows, type HeroImageRow } from "../model/hero-image-rows"
import { imageRoles } from "../model/character-image-viewer-data"

type Schemas = components["schemas"]
export type CharacterImageEntry = Schemas["HeroMediaEntry"]
export type CharacterImageGroup = Omit<Schemas["HeroMediaGroup"], "revision"> & { revision: Revision }
export type BadgeKind = Schemas["SkinBadgeView"]["kind"]
export type SkinBadgeTranslation = Schemas["SkinBadgeTranslation"]
export type SkinBadgeRecord = Schemas["SkinBadgeView"]
export type BadgeSkin = Schemas["SkinBadgeRelation"]
/** One body for both writes: the contract splits it into SkinBadgeCreate and SkinBadgeUpdate. */
export interface BadgeInput {
  code?: string
  regionCode?: string
  kind: BadgeKind
  translations: SkinBadgeTranslation[]
  expectedVersion?: number
}
export const characterImageKeys = {
  all: ["character-images"] as const,
  heroRows: (rulesetId: string, locale: string, q: string) =>
    ["character-images", "hero-rows", rulesetId, locale, q.trim()] as const,
  badges: ["skin-badges"] as const,
  badgeList: (rulesetId: string, locale: string, q: string) =>
    ["skin-badges", "list", rulesetId, locale, q.trim()] as const,
  badgeSkins: (id: string, rulesetId: string, locale: string) =>
    ["skin-badges", "skins", id, rulesetId, locale] as const,
  selectedBadge: (locale: string, code: string | null | undefined) =>
    ["skin-badges", "selected", locale, code] as const,
  dashboardBadges: ["skin-badges", "dashboard"] as const,
}
export function createCharacterImageApi(request: Request) {
  const params = (values: Record<string, string | number>) => {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(values)) if (String(value).trim()) query.set(key, String(value).trim())
    return query
  }
  const groups = (rulesetId: string, role: MediaRole, locale: string, q: string, page = 0, signal?: AbortSignal) =>
    request<PageSlice<CharacterImageGroup>>(
      `/admin/hero-media?${params({ rulesetId, role, locale, q, page, size: 20 })}`,
      {
        signal,
      },
    )
  return {
    groups,
    /** One page of heroes with all three image roles, asked for together and joined by hero. */
    heroRows: async (
      rulesetId: string,
      locale: string,
      q: string,
      page = 0,
      signal?: AbortSignal,
    ): Promise<PageSlice<HeroImageRow>> => {
      const [head, portrait, splash] = await Promise.all(
        imageRoles.map((role) => groups(rulesetId, role, locale, q, page, signal)),
      )
      return {
        ...portrait!,
        items: heroImageRows({ HEAD: head!.items, PORTRAIT: portrait!.items, SPLASH: splash!.items }),
      }
    },
    badges: (rulesetId: string, locale: string, q: string, page = 0, signal?: AbortSignal) =>
      request<PageSlice<SkinBadgeRecord>>(`/admin/skin-badges?${params({ rulesetId, locale, q, page, size: 20 })}`, {
        signal,
      }),
    badgeSkins: (id: string, rulesetId: string, locale: string, page = 0, signal?: AbortSignal) =>
      request<PageSlice<BadgeSkin>>(`/admin/skin-badges/${id}/skins?${params({ rulesetId, locale, page, size: 20 })}`, {
        signal,
      }),
    saveBadge: (value: BadgeInput, badge?: SkinBadgeRecord | null) =>
      request<SkinBadgeRecord>(`/admin/skin-badges${badge ? `/${badge.id}` : ""}`, {
        method: badge ? "PUT" : "POST",
        body: JSON.stringify(
          badge ? { expectedVersion: badge.version, kind: value.kind, translations: value.translations } : value,
        ),
      }),
    ...createPublishingApi(request),
  }
}

function optionsWith(
  options: ImageOption[] | undefined,
  previousMain: string | null | undefined,
  assetId: string,
  label: string | null,
) {
  const result = (options ?? []).map((option) => ({ ...option }))
  if (previousMain && !result.some((option) => option.assetId === previousMain))
    result.push({ assetId: previousMain, label: null })
  const existing = result.find((option) => option.assetId === assetId)
  if (existing) {
    if (label !== null) existing.label = label
  } else result.push({ assetId, label })
  return result
}

/** Change one image slot while retaining every other image, translation and source in the section. */
export function imageSectionChange(
  preview: Preview,
  entry: Pick<CharacterImageEntry, "ownerType" | "skinKey">,
  role: MediaRole,
  assetId: string,
  label: string | null,
  main: boolean,
): { section: "MEDIA_BINDINGS"; value: Bindings } | { section: "SKINS"; value: Skins } {
  if (entry.ownerType === "HERO") {
    const current = preview.content.MEDIA_BINDINGS ?? { bindings: {}, images: {}, sources: [] }
    return {
      section: "MEDIA_BINDINGS",
      value: {
        ...current,
        bindings: main ? { ...current.bindings, [role]: assetId } : { ...current.bindings },
        images: {
          ...current.images,
          [role]: optionsWith(current.images?.[role], current.bindings[role], assetId, label),
        },
      },
    }
  }
  const current = preview.content.SKINS
  if (!current?.skins.some((skin) => skin.skinKey === entry.skinKey))
    throw new Error("The selected skin no longer exists in this revision.")
  const field = role === "HEAD" ? "headAssetId" : role === "PORTRAIT" ? "portraitAssetId" : "artAssetId"
  return {
    section: "SKINS",
    value: {
      ...current,
      skins: current.skins.map((skin) =>
        skin.skinKey !== entry.skinKey
          ? skin
          : {
              ...skin,
              ...(main ? { [field]: assetId } : {}),
              images: { ...skin.images, [role]: optionsWith(skin.images?.[role], skin[field], assetId, label) },
            },
      ),
    },
  }
}
