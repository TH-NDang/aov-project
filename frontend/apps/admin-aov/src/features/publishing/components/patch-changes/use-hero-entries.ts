import { useMemo } from "react"
import { pickTranslation } from "@aov/ui/lib/translation-fallback"
import { useReferenceCatalog } from "../../../terminology/catalog"

export interface HeroEntry {
  id: string
  name: string
  iconAssetId: string | null
}

/** Hero names and head images from the reference catalog, one request for every hero. */
export function useHeroEntries(locale: string): HeroEntry[] {
  const { catalog } = useReferenceCatalog()
  return useMemo(
    () =>
      (catalog.data ?? [])
        .filter((entry) => entry.kind === "hero")
        .map((entry) => ({
          id: entry.heroId ?? entry.id,
          name: pickTranslation(entry.translations, locale)?.name ?? entry.id,
          iconAssetId: entry.iconAssetId ?? null,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, "vi")),
    [catalog.data, locale],
  )
}
