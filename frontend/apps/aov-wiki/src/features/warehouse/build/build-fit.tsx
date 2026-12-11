import { useQuery } from "@tanstack/react-query"
import { BuildFitNotes } from "@aov/ui/components/build-fit-notes"
import { buildFitWarnings } from "@aov/ui/lib/build-fit"
import { isEnglishLocale } from "@aov/ui/lib/locale-text"
import { warehouseName } from "@aov/ui/lib/warehouse-content"
import { useWikiContext } from "../../../context/wiki-context"
import type { BuildQuery } from "../../../lib/build-address"
import { heroKitIndexQuery } from "../../../lib/hero-api"
import { readArcanaPage } from "./arcana-page-model"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-fit.css"

/**
 * What looks out of place in the build (ADR-054), under the board: for the chosen hero, items and arcana its kit does
 * not use; for any build, an item held three times, a jungle item without Punish and the like. Notes only, nothing
 * is refused.
 */
export function BuildFit({
  hero,
  query,
  items,
  catalog,
}: {
  hero: { code: string; name: string } | undefined
  query: BuildQuery
  items: readonly (string | null)[]
  catalog: BuildCatalog
}) {
  const { region, locale } = useWikiContext()
  const kits = useQuery(heroKitIndexQuery(region))
  const kit = hero ? kits.data?.heroes.find((entry) => entry.code === hero.code) : undefined
  const arcana = catalog.arcana.arcana
  const warnings = buildFitWarnings({
    kit,
    items,
    itemOf: (code) => catalog.item.get(code)?.content,
    arcana: readArcanaPage(query.slots, arcana).map((piece) => ({ code: piece.id })),
    arcanaOf: (code) => arcana.find((entry) => entry.code === code),
    spellCode: query.spell,
  })
  const name = (entry: Parameters<typeof warehouseName>[0] | undefined, code: string) =>
    entry ? warehouseName(entry, locale) : code
  return (
    <BuildFitNotes
      className="wiki-build-fit"
      warnings={warnings}
      english={isEnglishLocale(locale)}
      names={{
        hero: hero?.name ?? "",
        item: (code) => name(catalog.item.get(code), code),
        arcana: (code) =>
          name(
            catalog.arcana.pool.find((entry) => entry.code === code),
            code,
          ),
      }}
    />
  )
}
