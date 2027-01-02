/** A part of a hero's page and the id of the element a jump to it lands on. */
export interface HeroSection {
  id: string
  vi: string
  en: string
}

/** Every section a hero page can have, in the wide layout's order. Those missing from a given hero are left out. */
export const HERO_SECTIONS: readonly HeroSection[] = [
  // Shorter than the section's own title, so the entry keeps to one line in the side column.
  { id: "wiki-version-changes", vi: "Thay đổi", en: "Changes" },
  { id: "wiki-kit-title", vi: "Bộ kỹ năng", en: "Abilities" },
  { id: "wiki-hero-traits", vi: "Đặc tính", en: "Traits" },
  { id: "wiki-hero-overview", vi: "Tổng quan", en: "Overview" },
  { id: "wiki-hero-stats", vi: "Chỉ số", en: "Stats" },
  { id: "wiki-hero-lore", vi: "Cốt truyện", en: "Lore" },
  { id: "wiki-hero-evaluation", vi: "Đánh giá", en: "Assessment" },
  { id: "wiki-hero-machine-builds", vi: "Build máy tạo", en: "Machine build" },
  { id: "wiki-hero-builds", vi: "Build thường lên", en: "Usual build" },
  { id: "wiki-hero-skins", vi: "Trang phục", en: "Skins" },
  { id: "wiki-hero-history", vi: "Lịch sử", en: "History" },
  { id: "hero-videos", vi: "Video", en: "Videos" },
  { id: "hero-posts", vi: "Bài viết", en: "Posts" },
  { id: "wiki-hero-related-title", vi: "Tướng cùng vị trí", en: "Same lane" },
]

/** The icon a jump chip wears, one of the Wiki's section marks. */
export type HeroJumpIcon = "spells" | "builds" | "skin" | "video"

/** A main part of the page, with the mark of its chip. */
export type HeroJump = HeroSection & { icon: HeroJumpIcon }

/**
 * The main parts a phone reader jumps to from under the hero's name, in the order of the page, each with a word short
 * enough for a chip. They land on the same elements as the page's contents.
 */
export const HERO_JUMPS: readonly HeroJump[] = [
  { id: "wiki-kit-title", vi: "Kỹ năng", en: "Skills", icon: "spells" },
  { id: "wiki-hero-builds", vi: "Build", en: "Builds", icon: "builds" },
  { id: "wiki-hero-skins", vi: "Trang phục", en: "Skins", icon: "skin" },
  { id: "hero-videos", vi: "Video", en: "Videos", icon: "video" },
]

/** The jumps whose part is on the page, in the page's order. Parts load on their own schedule or hide when empty. */
export function presentJumps(onPage: (id: string) => boolean) {
  return HERO_JUMPS.filter((jump) => onPage(jump.id))
}
