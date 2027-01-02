/**
 * The words players type into a search box that the names on the site do not hold: other names of a section, the
 * nicknames of heroes, the short forms of lanes and roles, the English names of talents on the Vietnamese pages, and
 * the words that say what a search is for ("new", "build", "skins"). The Wiki's search reads these lists; Stream can
 * read the same ones.
 *
 * How to edit: every entry is a plain string, written as players type it. Accents are optional: a word written with
 * accents is still found by a search typed without them, and a search typed with accents must carry the same ones. A
 * hero, a talent or a lane is named by its code, as the address of its page and the data name it. Add only words
 * players really use: a wrong word sends readers to the wrong page.
 *
 * Every list is matched against what a reader types and is never shown, so none of it needs an English counterpart.
 */

/**
 * Other words for a section of the Wiki or one of its pages, by the section's key (`wikiSections`); `testServer` is
 * the page of the game's test server, under the patch notes.
 */
// vi-only: words matched against what a reader types, never shown.
export const SECTION_WORDS: Readonly<Record<string, readonly string[]>> = {
  heroes: ["hero", "heroes", "tướng", "champion"],
  skins: ["skin", "skins"],
  ranked: ["rank", "xếp hạng", "tỉ lệ thắng", "tỷ lệ thắng", "win rate", "meta", "tier list", "bảng xếp hạng"],
  matchups: ["khắc chế", "tướng khắc chế", "đồ khắc chế", "counter", "counters", "matchup", "tier list"],
  battlePass: ["battle pass", "ssm"],
  items: ["item", "items", "đồ", "trang bị", "equipment"],
  arcana: ["ngọc", "arcana"],
  spells: ["phép bổ trợ", "bổ trợ", "spell", "spells"],
  builds: ["build đồ", "lên đồ", "cách lên đồ"],
  modes: ["game mode", "chế độ chơi"],
  map: ["bản đồ", "minimap"],
  statLimits: [
    "giới hạn",
    "giới hạn thuộc tính",
    "chỉ số tối đa",
    "thuộc tính",
    "tốc đánh tối đa",
    "tốc chạy tối đa",
    "max tốc đánh",
    "max giảm hồi chiêu",
    "stat cap",
    "stat limit",
    "cap",
  ],
  settings: ["setting", "settings", "cài đặt", "thiết lập", "đồ họa", "điều khiển", "fps"],
  // "update" (in either language) and "latest patch" are not here: they ask for the newest patch first (see
  // SEARCH_WORDS), and the section comes right after it.
  updates: ["patch", "patch notes", "bản cập nhật", "phiên bản"],
  terms: ["glossary", "từ điển"],
  videos: ["clip", "youtube"],
  officialLinks: ["link", "trang chủ game", "tải game", "nạp quân huy", "giftcode", "hỗ trợ", "fanpage", "garena"],
  testServer: [
    "máy chủ thử nghiệm",
    "máy chủ thử",
    "server thử nghiệm",
    // The usual slip of "server".
    "sever thử nghiệm",
    "thử nghiệm",
    "test server",
    "advance server",
    "beta",
    "beta server",
  ],
}

/** What a word of a search asks for, beyond the names it matches. */
export type SearchMeaning =
  /** Something new: the newest patch, the test server, what the newest patch changed. */
  | "new"
  /** The game's test server. */
  | "testServer"
  /** The patch notes: the newest patch first, or the patch of a date typed with it. */
  | "update"
  /** The things a search for something new may be about. */
  | "heroes"
  | "skins"
  | "items"
  /** What the newest patch made stronger or weaker; with a hero, that hero's page. */
  | "changes"
  /** A part of a hero's pages, asked for with the hero's name ("build raz"). */
  | "build"
  | "arcana"
  | "enchantments"
  | "spell"
  | "videos"
  /** The guides among a hero's videos. */
  | "guide"
  | "kit"

/**
 * Words that say what a search is for, each with what it asks for. A phrase of several words counts only as a whole,
 * and the longest phrase wins. A word may mean two things: "skin" asks for the skins of a hero typed with it ("skin
 * raz"), and for skins when it comes with "new" ("new skin"). A phrase that means nothing keeps its words from meaning
 * something alone: "patch notes" names the section, it does not ask for the newest patch.
 */
// vi-only: words matched against what a reader types, never shown.
export const SEARCH_WORDS: readonly { means: readonly SearchMeaning[]; words: readonly string[] }[] = [
  { means: ["new"], words: ["mới", "mới nhất", "mới ra", "gần đây", "new", "newest", "latest", "recent"] },
  { means: ["new", "testServer"], words: ["beta"] },
  {
    means: ["testServer"],
    words: ["thử nghiệm", "máy chủ thử nghiệm", "server thử nghiệm", "sever thử nghiệm", "test server"],
  },
  { means: ["update"], words: ["cập nhật", "bản cập nhật", "phiên bản", "update", "updates", "patch", "patches"] },
  { means: [], words: ["patch notes", "ghi chú cập nhật"] },
  { means: ["heroes"], words: ["tướng", "hero", "heroes", "champion"] },
  { means: ["skins"], words: ["skin", "skins", "trang phục"] },
  { means: ["items", "build"], words: ["trang bị", "đồ", "item", "items", "equipment"] },
  { means: ["build"], words: ["build", "builds", "lên đồ", "cách lên đồ"] },
  { means: ["arcana"], words: ["bảng ngọc", "ngọc", "arcana"] },
  { means: ["enchantments"], words: ["phù hiệu", "bảng phù hiệu", "enchantment", "enchantments"] },
  { means: ["spell"], words: ["phụ trợ", "bổ trợ", "phép bổ trợ", "talent", "spell"] },
  { means: ["videos"], words: ["video", "videos", "clip"] },
  { means: ["guide"], words: ["hướng dẫn", "cách chơi", "guide", "guides", "combo"] },
  { means: ["kit"], words: ["kỹ năng", "bộ kỹ năng", "skill", "skills", "abilities"] },
  { means: ["changes"], words: ["nerf", "buff", "thay đổi", "changes"] },
]

/**
 * Words a search never takes for a slip of another word, besides every word of the lists above: "gank" is not a
 * misspelt word one letter away, nor "skin" a misspelt "skill".
 */
// vi-only: words matched against what a reader types, never shown.
export const KNOWN_WORDS: readonly string[] = [
  "gank",
  "farm",
  "rank",
  "meta",
  "tier",
  "carry",
  "lane",
  "ult",
  "ulti",
  "đấu hạng",
  "tết",
]

/**
 * Nicknames of heroes, by the hero's code. Only names players are known to use: a guess here sends a reader to the
 * wrong hero.
 */
// vi-only: words matched against what a reader types, never shown.
export const HERO_NICKNAMES: Readonly<Record<string, readonly string[]>> = {
  // The Monkey King.
  wukong: ["khỉ"],
  // The hero's name, translated.
  butterfly: ["bướm"],
}

/** Short words for each lane of the hero filter, by the lane's value (`HERO_POSITIONS`). */
// vi-only: words matched against what a reader types, never shown.
export const LANE_WORDS: Readonly<Record<string, readonly string[]>> = {
  TOP: ["top", "caesar"],
  JUNGLE: ["rừng", "jgl", "jug"],
  MID: ["mid"],
  DRAGON: ["ad", "adc"],
  SUPPORT: ["sp", "sup", "roam"],
}

/** Short words for each role of the hero filter, by the role's value (`HERO_ROLES`). */
export const ROLE_WORDS: Readonly<Record<string, readonly string[]>> = {
  MARKSMAN: ["ad", "adc"],
  SUPPORT: ["sp", "sup"],
}

/**
 * Other names of a talent, by its code: the names players brought from other games, and the game's English names
 * (frontend/docs/TEN-RIENG-VIET-ANH.md), so a Vietnamese page finds the talent by them too.
 */
export const SPELL_WORDS: Readonly<Record<string, readonly string[]>> = {
  "toc-bien": ["flash", "flicker"],
  "trung-tri": ["smite", "punish"],
  "cap-cuu": ["heal"],
  "ngat-ngu": ["daze"],
  "thanh-tay": ["purify"],
  "boc-pha": ["execute"],
  "cam-tru": ["disrupt"],
}

/** A word of an item's name and the other words players type for it: every pair of boots is found by "boots". */
// vi-only: words matched against an item's name and what a reader types, never shown.
export const ITEM_NAME_WORDS: readonly { word: string; also: readonly string[] }[] = [{ word: "giày", also: ["boots"] }]

/** Other words for a stat of the equipment and arcana filters, by the filter's key (`ITEM_STAT_FILTERS`). */
export const STAT_WORDS: Readonly<Record<string, readonly string[]>> = {
  pierce: ["armor pen", "magic pen", "penetration"],
  cooldown: ["cdr"],
}

/**
 * The words of a skin's tier: the word written before its letters (as in "SSS tier") and the word of a label sold for a
 * limited time, whose code holds `LIMITED_SKIN_CODE`.
 */
// vi-only: words matched against what a reader types, never shown.
export const SKIN_TIER_WORDS = { tier: ["bậc", "tier"], limited: ["hữu hạn", "limited"] } as const

/** What the code of a skin label sold for a limited time holds (`s-plus-huu-han-vn-1`). */
export const LIMITED_SKIN_CODE = "huu-han"
