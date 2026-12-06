import { useMemo, type CSSProperties } from "react"
import { CatalogShowcase, type ShowcaseIntro } from "../../../components/catalog-showcase"
import { WikiImage } from "../../../components/wiki-image"
import type { HeroListItem } from "../../../lib/hero-api"
import { BUILD_ITEM_SLOTS } from "../../../lib/build-address"
import { WarehouseArtwork } from "../warehouse-artwork"
import type { WarehouseItem } from "../use-item-catalog"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-head.css"

/**
 * The Build page's head: the six item slots of the build on a rack, as the game's loadout shows them, with the hero the
 * build is for looking on from the right. Before any item is chosen the rack holds the dearest items of the shop.
 */
export function BuildHead({
  intro,
  hero,
  items,
  catalog,
}: {
  intro: ShowcaseIntro
  hero: HeroListItem | undefined
  items: readonly (string | null)[]
  catalog: BuildCatalog
}) {
  const chosen = items.some(Boolean)
  const shown = useMemo((): (WarehouseItem | undefined)[] => {
    if (chosen) return items.map((code) => (code ? catalog.item.get(code) : undefined))
    return [...catalog.items].sort((a, b) => (b.content.price ?? 0) - (a.content.price ?? 0)).slice(0, BUILD_ITEM_SLOTS)
  }, [chosen, items, catalog])
  const picture = hero?.portrait?.currentVersion ?? hero?.head?.currentVersion

  return (
    <CatalogShowcase
      {...intro}
      short
      scene={
        <>
          {picture && (
            <WikiImage
              className="wiki-build-head-hero"
              frameWidth={360}
              src={picture.url}
              focus={picture.focalPoint}
              alt=""
              decoding="async"
            />
          )}
          <div className="wiki-build-head-rack" data-hero={picture ? "" : undefined} data-sample={!chosen || undefined}>
            {Array.from({ length: BUILD_ITEM_SLOTS }, (_, at) => {
              const entry = shown[at]
              return (
                <span
                  key={at}
                  className="wiki-build-head-slot"
                  data-empty={entry ? undefined : ""}
                  style={{ "--i": at } as CSSProperties}
                >
                  {entry && <WarehouseArtwork entry={entry} kind="items" />}
                </span>
              )
            })}
          </div>
        </>
      }
    />
  )
}
