import { useQuery } from "@tanstack/react-query"
import { backendRequest } from "@/app/auth/session"
import { createPublishingApi, publishingKeys } from "@/lib/api/publishing-api"
import type { MediaUsageItem } from "../../model/media-usage"

const api = createPublishingApi(backendRequest)
const SKIN = "SKIN_PORTRAIT:"

/** The use of an image as the portrait of a hero or a skin, the one readers see before any other. */
const portraitUse = (items: readonly MediaUsageItem[]) => {
  const uses = items.filter(
    ({ ownerType, propertyRole, revisionId, scope }) =>
      ownerType === "HERO" &&
      !!revisionId &&
      scope !== "HISTORICAL" &&
      (propertyRole === "PORTRAIT" || propertyRole.startsWith(SKIN)),
  )
  return uses.find((use) => use.scope === "CURRENT") ?? uses[0]
}

/** The cover a portrait can be cut from again: the one of the same hero or skin. */
export function useCoverOf(items: readonly MediaUsageItem[], enabled: boolean) {
  const use = portraitUse(items)
  const hero = useQuery({
    queryKey: publishingKeys.preview(use?.ownerId ?? "", use?.revisionId ?? ""),
    queryFn: () => api.read(use!.ownerId, use!.revisionId!),
    enabled: enabled && !!use,
    staleTime: 60_000,
  })
  if (!use || !hero.data) return null
  const { MEDIA_BINDINGS: media, SKINS: skins } = hero.data.content
  if (use.propertyRole === "PORTRAIT") return media?.bindings.SPLASH ?? null
  const key = use.propertyRole.slice(SKIN.length)
  return skins?.skins.find((skin) => skin.skinKey === key)?.artAssetId ?? null
}
