import { BUILD_TAB } from "./build-address"
import { warehouseKind } from "./warehouse-types"
import type { WikiSectionKey } from "./wiki-sections"

/** Whether an internal path is `prefix` itself or a page under it. */
const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`)

/**
 * The section an internal path belongs to, for marking it in the sidebar, the contents sheet and the phone bar. Pages
 * outside the library (home, contact, account) belong to none.
 */
export function sectionOfPath(path: string): WikiSectionKey | undefined {
  if (under(path, "/settings")) return "settings"
  if (under(path, "/videos")) return "videos"
  if (under(path, "/official-links")) return "officialLinks"
  if (under(path, "/battle-pass")) return "battlePass"
  if (under(path, "/ranked")) return "ranked"
  if (under(path, "/matchups")) return "matchups"
  if (under(path, "/stat-limits")) return "statLimits"
  if (under(path, "/map")) return "map"
  if (under(path, "/modes")) return "modes"
  if (under(path, "/terms")) return "terms"
  if (under(path, "/updates")) return "updates"
  if (under(path, `/warehouse/${BUILD_TAB}`)) return "builds"
  if (under(path, "/warehouse")) return warehouseKind(path.split("/")[2] ?? null)
  if (under(path, "/skins")) return "skins"
  if (under(path, "/hero")) return "heroes"
  return undefined
}
