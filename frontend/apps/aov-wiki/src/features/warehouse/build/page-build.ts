import { isEmptyBuild, type BuildQuery } from "../../../lib/build-address"
import type { BuildLook } from "../../../lib/build-look"
import type { HeroListItem } from "../../../lib/hero-api"
import type { SkinEntry } from "../../../lib/skin-api"
import { readSharedBuild, sharedBuildSkin, type SharedBuild, type SharedCatalog } from "./shared-build"
import type { BuildCatalog } from "./use-build-catalog"

/**
 * The build on the page as its link describes it, so that the page's head, the share sheet and what a chat app gets
 * from the share service say the same (ADR-066); null while there is nothing in it to share.
 */
export function readPageBuild(
  query: BuildQuery,
  catalog: BuildCatalog,
  hero: HeroListItem | undefined,
  locale: string,
  shown?: { look: BuildLook | null; skins: readonly SkinEntry[] },
): SharedBuild | null {
  if (isEmptyBuild(query)) return null
  const entries = {
    items: catalog.items,
    enchantments: [...catalog.enchantment.values()],
    arcana: catalog.arcanaEntries,
    spells: [...catalog.spell.values()],
  } as unknown as SharedCatalog
  const skin = shown?.look?.skin && shown.skins.find((entry) => entry.skinKey === shown.look!.skin)
  const build = readSharedBuild(
    query,
    entries,
    hero ? { code: hero.code, name: hero.name, art: hero.portrait?.currentVersion?.url } : null,
    locale,
    { look: shown?.look ?? null, skin: skin ? sharedBuildSkin(skin) : null },
  )
  return isEmptyBuild(build.query) ? null : build
}
