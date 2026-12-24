export const wikiSections = [
  {
    key: "heroes",
    icon: "hero",
    path: "/hero",
    group: "characters",
  },
  {
    key: "skins",
    icon: "skin",
    path: "/skins",
    group: "characters",
  },
  {
    key: "ranked",
    icon: "ranked",
    path: "/ranked",
    group: "characters",
  },
  {
    key: "battlePass",
    icon: "battlePass",
    path: "/battle-pass",
    group: "characters",
  },
  {
    key: "items",
    icon: "items",
    path: "/warehouse/items",
    group: "warehouse",
  },
  {
    key: "enchantments",
    icon: "enchantments",
    path: "/warehouse/enchantments",
    group: "warehouse",
  },
  {
    key: "arcana",
    icon: "arcana",
    path: "/warehouse/arcana",
    group: "warehouse",
  },
  {
    key: "spells",
    icon: "spells",
    path: "/warehouse/spells",
    group: "warehouse",
  },
  {
    key: "builds",
    icon: "builds",
    path: "/warehouse/builds",
    group: "warehouse",
  },
  {
    key: "modes",
    icon: "mode",
    path: "/modes",
    group: "play",
  },
  {
    key: "map",
    icon: "map",
    path: "/map",
    group: "play",
  },
  {
    key: "settings",
    icon: "gameSettings",
    path: "/settings",
    group: "play",
  },
  {
    key: "updates",
    icon: "updates",
    path: "/updates",
    group: "news",
  },
  {
    key: "terms",
    icon: "terms",
    path: "/terms",
    group: "news",
  },
  {
    key: "videos",
    icon: "video",
    path: "/videos",
    group: "news",
  },
] as const

export type WikiSectionKey = (typeof wikiSections)[number]["key"]

/** The name of each section and group of sections, in Vietnamese and English. */
export const SECTION_NAMES: Record<string, readonly [string, string]> = {
  characters: ["Sổ tay nhân vật", "Character handbook"],
  heroes: ["Tướng", "Heroes"],
  skins: ["Trang phục", "Skins"],
  ranked: ["Meta tướng", "Hero Meta"],
  battlePass: ["Sổ sứ mệnh", "Battle Pass"],
  warehouse: ["Kho trang bị", "Armory"],
  items: ["Trang bị", "Equipment"],
  enchantments: ["Phù hiệu", "Enchantments"],
  arcana: ["Bảng ngọc", "Arcana"],
  spells: ["Phụ trợ", "Talents"],
  builds: ["Build", "Builds"],
  news: ["Tham khảo", "Reference"],
  updates: ["Ghi chú cập nhật", "Patch notes"],
  updatesShort: ["Cập nhật", "Updates"],
  terms: ["Thuật ngữ", "Glossary"],
  videos: ["Video", "Videos"],
  map: ["Bản đồ", "Maps"],
  mode: ["Chế độ chơi", "Game modes"],
  modes: ["Chế độ chơi", "Game modes"],
  play: ["Lối chơi", "Gameplay"],
  settings: ["Cài đặt game", "Game settings"],
}
