import type { BuildSuggestion, Catalog, Reference } from "@aov/community-contracts"
import { catalog } from "./esports-data"

/*
 * Emblems, stones and suggestions for the browser fixture, so the build of a player can be looked at whole. The names
 * are sample names for the fixture only, and the pictures are served by whoever runs the fixture, if at all.
 */

const R = "/fixture-icons"
const BRANCHES = ["thap-quang-minh", "vuc-hon-mang", "rung-nguyen-sinh", "thanh-khoi-nguyen"] as const
const EMBLEM_NAMES: Record<(typeof BRANCHES)[number], string[][]> = {
  "thap-quang-minh": [
    ["Sung mãn", "Kiên cố", "Ánh sáng"],
    ["Bí quyết", "Thánh khí", "Hộ thể"],
    ["Thần quang", "Phán quyết", "Thánh ân"],
  ],
  "vuc-hon-mang": [
    ["Ma hỏa", "Hắc ám", "Cuồng huyết"],
    ["Cường công", "Sát ý", "Hủy diệt"],
    ["Đấu khí", "Diệt vong", "Huyết ma"],
  ],
  "rung-nguyen-sinh": [
    ["Linh hoạt", "Nhanh nhẹn", "Tái sinh"],
    ["Bơm máu", "Ám kích", "Thợ săn"],
    ["Mãnh thú", "Tinh linh", "Bão rừng"],
  ],
  "thanh-khoi-nguyen": [
    ["Phản hồi", "Lặng lẽ", "Tích lũy"],
    ["Luyện kim", "Khởi nguyên", "Tĩnh lặng"],
    ["Chuyển sinh", "Thiên mệnh", "Nguyên tố"],
  ],
}
const STONE_NAMES = {
  RED: ["Công vật lý/Xuyên giáp", "Tỉ lệ chí mạng", "Công phép/Tốc đánh", "Tốc đánh/Hút máu"],
  PURPLE: ["Máu tối đa", "Hồi chiêu/Tốc chạy", "Hút máu/Giáp", "Tốc đánh/Tốc chạy"],
  GREEN: ["Giáp", "Giáp phép", "Xuyên giáp/Hồi chiêu", "Công phép/Xuyên giáp phép"],
} as const
const COLOR_WORDS = { RED: "Đỏ", PURPLE: "Tím", GREEN: "Xanh" } as const

const emblems: Reference[] = BRANCHES.flatMap((branch) =>
  EMBLEM_NAMES[branch].flatMap((names, at) =>
    names.map((name, place) => ({
      id: `${branch}-${at + 1}-${place}`,
      code: `${branch}-${at + 1}-${place}`,
      name,
      branchCode: branch,
      tier: at + 1,
      iconUrl: `${R}/phu-hieu/${branch}-${at + 1}-${place}.png`,
    })),
  ),
)
const arcana: Reference[] = (Object.keys(STONE_NAMES) as (keyof typeof STONE_NAMES)[]).flatMap((color) =>
  STONE_NAMES[color].map((stats, at) => ({
    id: `${color.toLowerCase()}-${at}`,
    code: `${color.toLowerCase()}-${at}`,
    name: `${COLOR_WORDS[color]} III ${stats}`,
    color,
    tier: 3,
    iconUrl: `${R}/ngoc/${color.toLowerCase()}-${at}.png`,
  })),
)

/** The fixture's catalogue with emblems and stones. */
export const loadoutCatalog: Catalog = { ...catalog, enchantments: emblems, arcana }

const items = catalog.items.filter((item) => item.tier === 3).map((item) => item.id)

/** What any hero of the fixture is likely to take, as if it had been recorded in earlier games. */
export const buildSuggestion = (heroId: string, lane: string | null): BuildSuggestion => ({
  heroId,
  lane: (lane as BuildSuggestion["lane"]) ?? null,
  roles: [],
  spells: {
    basis: "HERO",
    games: 6,
    heroes: [heroId],
    picks: [
      { id: "trung-tri", games: 4 },
      { id: "toc-bien", games: 2 },
    ],
  },
  enchantments: {
    basis: "HERO",
    games: 6,
    heroes: [heroId],
    picks: [
      { id: "vuc-hon-mang-3-0", games: 4, primary: true, tier: 3 },
      { id: "thap-quang-minh-3-0", games: 2, primary: true, tier: 3 },
    ],
    combos: [
      {
        games: 3,
        picks: [
          { id: "vuc-hon-mang-3-0", games: 3, primary: true, tier: 3 },
          { id: "vuc-hon-mang-2-0", games: 3, primary: true, tier: 2 },
          { id: "vuc-hon-mang-1-0", games: 3, primary: true, tier: 1 },
          { id: "rung-nguyen-sinh-1-0", games: 3, primary: false, tier: 1 },
          { id: "rung-nguyen-sinh-2-1", games: 3, primary: false, tier: 2 },
        ],
      },
    ],
  },
  arcana: {
    basis: "HERO",
    games: 6,
    heroes: [heroId],
    picks: [
      { id: "red-0", games: 5, color: "RED", count: 10 },
      { id: "purple-1", games: 4, color: "PURPLE", count: 10 },
      { id: "green-0", games: 4, color: "GREEN", count: 10 },
    ],
    combos: [
      {
        games: 3,
        picks: [
          { id: "red-0", games: 3, color: "RED", count: 10 },
          { id: "purple-1", games: 3, color: "PURPLE", count: 10 },
          { id: "green-0", games: 3, color: "GREEN", count: 10 },
        ],
      },
    ],
  },
  items: {
    basis: "HERO",
    games: 6,
    heroes: [heroId],
    picks: items.slice(0, 6).map((id, at) => ({ id, games: 6 - at })),
  },
})
