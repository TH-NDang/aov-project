import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import type { FitArcana, FitItem, FitNames, HeroKit } from "@aov/ui/lib/build-fit"
import { pickTranslation } from "@aov/ui/lib/translation-fallback"
import { backendRequest } from "@/app/auth/session"
import { defaultRulesetId } from "@/lib/default-ruleset"
import { createPublishingApi, publishingKeys } from "@/lib/api/publishing-api"
import { useWarehouseCatalog } from "@/features/warehouse/api/warehouse-api"
import { buildKeys, buildsApi } from "./builds-api"

/** The market whose published heroes the warnings read; builds are entered for the VN game. */
const KIT_REGION = "VN"

const publishing = createPublishingApi(backendRequest)

export interface BuildFitFacts {
  /** Whether the kits and the item and arcana warehouses have loaded; no warning is shown before. */
  ready: boolean
  kit: (heroCode: string | null | undefined) => HeroKit | undefined
  item: (code: string) => FitItem | undefined
  arcana: (code: string) => FitArcana | undefined
  /** The code of an item, arcana or spell by its identifier, for builds that hold identifiers. */
  code: (id: string | null | undefined) => string | undefined
  /** The words of a warning about a hero. */
  names: (heroName: string) => FitNames
}

/**
 * What the build warnings (ADR-054) read, by code: each hero's kit from the Wiki's public index and each item's and
 * arcana's stats from the warehouse, the same for recommended builds and for the recorder.
 */
export function useBuildFit(): BuildFitFacts {
  const rulesets = useQuery({ queryKey: publishingKeys.rulesets, queryFn: publishing.rulesets, staleTime: 60000 })
  const ruleset = defaultRulesetId(rulesets.data)
  const items = useWarehouseCatalog("items", ruleset, "vi-VN")
  const arcana = useWarehouseCatalog("arcana", ruleset, "vi-VN")
  const spells = useWarehouseCatalog("spells", ruleset, "vi-VN")
  const kits = useQuery({
    queryKey: buildKeys.kits(KIT_REGION),
    queryFn: ({ signal }) => buildsApi.heroKits(KIT_REGION, signal),
    staleTime: 300_000,
  })
  return useMemo(() => {
    const kitByCode = new Map(kits.data?.heroes.map((hero) => [hero.code, hero]))
    const itemByCode = new Map(items.data?.map((entry) => [entry.code, entry.content]))
    const arcanaByCode = new Map(arcana.data?.map((entry) => [entry.code, entry.content]))
    const codes = new Map(
      [items.data, arcana.data, spells.data].flatMap(
        (list) => list?.map((entry) => [entry.id, entry.code] as const) ?? [],
      ),
    )
    const name = (content: { translations: { locale: string; name: string }[] } | undefined, code: string) =>
      pickTranslation(content?.translations, "vi-VN")?.name ?? code
    return {
      ready: !!kits.data && !!items.data && !!arcana.data,
      kit: (code) => (code ? kitByCode.get(code) : undefined),
      item: (code) => itemByCode.get(code),
      arcana: (code) => arcanaByCode.get(code),
      code: (id) => (id ? codes.get(id) : undefined),
      names: (hero) => ({
        hero,
        item: (code) => name(itemByCode.get(code), code),
        arcana: (code) => name(arcanaByCode.get(code), code),
      }),
    }
  }, [kits.data, items.data, arcana.data, spells.data])
}
