import { foldEntitySearch } from "@aov/ui/lib/entity-rich-text"
import { damageWords, placeWords, buildChange } from "@aov/ui/lib/machine-build"
import type { PublicHero } from "@/lib/public-heroes"
import type { MachineBuild, ReviewStatus } from "./machine-builds-api"

/** A build with the hero it is for, as the Wiki names and draws them. */
export interface MachineBuildRow {
  build: MachineBuild
  name: string
  faceUrl?: string
}

/** What sets a build apart from the version before, to narrow the list by. */
export type ChangeFilter = "new" | "changed" | "same"

export const STATUS_LABELS: Record<ReviewStatus, string> = {
  WAITING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Đã bỏ",
}

export const CHANGE_LABELS: Record<ChangeFilter, string> = {
  new: "Có món mới",
  changed: "Khác bản trước",
  same: "Giống bản trước",
}

/** How the build is played, in words: its kind of damage, then where. */
export const wayOf = ({ damageKind, place }: Pick<MachineBuild, "damageKind" | "place">) =>
  `${damageWords(damageKind)}, ${placeWords(place).toLocaleLowerCase("vi")}`

/** Builds by the name of their hero, and of one hero the one more of their players build first. */
export function buildRows(builds: readonly MachineBuild[], heroes: readonly PublicHero[] = []): MachineBuildRow[] {
  const known = new Map(heroes.map((hero) => [hero.id, hero]))
  return builds
    .map((build) => {
      const hero = known.get(build.heroId)
      return { build, name: hero?.name ?? build.heroCode ?? "Tướng không còn trên Wiki", faceUrl: hero?.head }
    })
    .sort((a, b) => a.name.localeCompare(b.name, "vi") || b.build.made.ownBuilds - a.build.made.ownBuilds)
}

const CHANGES: Record<ChangeFilter, (build: MachineBuild) => boolean> = {
  new: ({ items, made }) => made.picks.some((pick) => pick.fresh && items.includes(pick.itemId)),
  changed: ({ items, made }) => buildChange(items, made.previous).added.length > 0,
  same: ({ items, made }) => !buildChange(items, made.previous).added.length,
}

export function narrowRows(
  rows: readonly MachineBuildRow[],
  { query = "", status, change }: { query?: string; status?: ReviewStatus; change?: ChangeFilter },
) {
  const asked = foldEntitySearch(query.trim())
  return rows.filter(
    ({ build, name }) =>
      (!asked || foldEntitySearch(name).includes(asked)) &&
      (!status || build.status === status) &&
      (!change || CHANGES[change](build)),
  )
}

/** The next build in the list still to be looked at, going round from the one named. */
export function nextWaiting(rows: readonly MachineBuildRow[], after: string) {
  const at = rows.findIndex(({ build }) => build.id === after)
  return [...rows.slice(at + 1), ...rows.slice(0, Math.max(at, 0))].find(({ build }) => build.status === "WAITING")
}

/** The items as the machine chose them, before an editor changed any. */
export const machineItems = ({ made }: MachineBuild) => made.picks.map((pick) => pick.itemId)

/** An item put in a slot; the one it holds elsewhere in the build trades places with what stood there. */
export function withItem(items: readonly string[], slot: number, id: string) {
  const at = items.indexOf(id)
  return items.map((item, place) => (place === slot ? id : place === at ? items[slot]! : item))
}
