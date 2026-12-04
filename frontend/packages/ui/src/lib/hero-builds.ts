/**
 * How a recommended build reads (ADR-026), shared so the Wiki's hero page and Admin's review of a capture name and
 * order its parts the same way.
 */

/** What a build is made of, as the hero page names it, in Vietnamese and English. */
export const BUILD_PART_NAMES = {
  items: ["Trang bị theo thứ tự lên đồ", "Items in buying order"],
  enchantments: ["Phù hiệu", "Enchantments"],
  arcana: ["Ngọc", "Arcana"],
  spell: ["Phụ trợ", "Talent"],
} as const satisfies Record<string, readonly [string, string]>

/** A list of builds with no arcana page at all leaves the arcana part out instead of saying so on every build. */
export const buildsHaveArcana = (builds: readonly { arcana: readonly unknown[] }[]) =>
  builds.some((build) => build.arcana.length > 0)

/** The game shows the three enchantments of the main branch joined and the two side slots apart. */
export function enchantmentBranches<T extends { slot: number }>(entries: readonly T[]) {
  const ordered = [...entries].sort((a, b) => a.slot - b.slot)
  return { main: ordered.filter((entry) => entry.slot <= 3), side: ordered.filter((entry) => entry.slot > 3) }
}

/** The line under a build that several pro players chose alike, in Vietnamese and English. */
export const chosenTogether = (players: number) =>
  [`${players} người chơi pro cùng chọn`, `Chosen by ${players} pro players`] as const
