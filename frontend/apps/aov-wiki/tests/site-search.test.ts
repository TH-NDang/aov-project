import assert from "node:assert/strict"
import { test } from "node:test"
import {
  MATCH_RANK,
  groupResults,
  rankEntries,
  highlightParts,
  matchRanges,
  nearWord,
  prepareSearchable,
  searchQuery,
  searchRank,
  snippet,
} from "../src/lib/site-search.ts"
import { readIntent, searchFindings, type IntentEntry, type SearchSection } from "../src/lib/search-intent.ts"
import { buildPath } from "../src/lib/build-address.ts"
import {
  HERO_NICKNAMES,
  ITEM_NAME_WORDS,
  LANE_WORDS,
  LIMITED_SKIN_CODE,
  ROLE_WORDS,
  SECTION_WORDS,
  SKIN_TIER_WORDS,
  SPELL_WORDS,
  STAT_WORDS,
} from "@aov/ui/lib/search-vocabulary"

const rank = (names: string[], search: string, extra: { related?: string[]; text?: string } = {}) =>
  searchRank(prepareSearchable({ names, ...extra }), searchQuery(search)!)

test("a name that is the search comes first, then one that starts with it, then one that holds it", () => {
  assert.equal(rank(["Raz"], "raz"), MATCH_RANK.exact)
  assert.equal(rank(["Raz"], "ra"), MATCH_RANK.start)
  assert.equal(rank(["Lữ Bố"], "bo"), MATCH_RANK.words)
  assert.equal(rank(["Dextra"], "ra"), MATCH_RANK.inside)
})

test("a search without accents or spaces still finds an accented name", () => {
  assert.equal(rank(["Lữ Bố"], "lu bo"), MATCH_RANK.exact)
  assert.equal(rank(["Lữ Bố"], "lubo"), MATCH_RANK.exact)
  assert.equal(rank(["Điêu Thuyền"], "dieu"), MATCH_RANK.start)
})

test("a letter typed with accents must carry them in the name; a plain letter matches any", () => {
  assert.equal(rank(["Sát thương chuẩn"], "chúa"), undefined)
  assert.equal(rank(["Chúa tể"], "chúa"), MATCH_RANK.start)
  assert.equal(rank(["Chúa tể"], "chua"), MATCH_RANK.start)
  assert.equal(rank(["Chúa tể"], "chúa te"), MATCH_RANK.exact)
  assert.equal(rank(["Chua"], "chúa"), undefined)
  assert.equal(rank(["Da Vinci"], "đa"), undefined)
  assert.equal(rank(["Đá tảng"], "da"), MATCH_RANK.start)
  assert.equal(rank(["Quận chúa Tuyết"], "chúa"), MATCH_RANK.words)
  // An accent written apart from its letter still counts as the same letter.
  assert.equal(rank(["Chu\u0301a te\u0302\u0309"], "chúa tể"), MATCH_RANK.exact)
  assert.equal(rank(["X"], "chúa", { text: "Gây sát thương chuẩn lên mục tiêu." }), undefined)
  assert.equal(rank(["X"], "chúa", { text: "Hóa thân thành Chúa tể bóng tối." }), MATCH_RANK.text)
})

test("the words of a search may come in any order", () => {
  assert.equal(rank(["Kiếm Bão Tố"], "to bao"), MATCH_RANK.words)
})

test("one wrong, missing or swapped letter in a long enough word is forgiven", () => {
  assert.equal(rank(["Nakroth"], "nakorth"), MATCH_RANK.near)
  assert.equal(rank(["Murad"], "murd"), MATCH_RANK.near)
  assert.equal(rank(["Raz"], "rax"), undefined)
  assert.ok(nearWord("tulen", "tulen"))
  assert.ok(!nearWord("tulen", "tel"))
})

test("a hero is found by any of its names, at the best rank among them", () => {
  assert.equal(rank(["Flowborn (Xạ thủ)", "flowborn-marksman"], "marksman"), MATCH_RANK.words)
  assert.equal(rank(["Điêu Thuyền", "diaochan"], "diao"), MATCH_RANK.start)
})

test("a match on a related name ranks below a match on the entry's own name", () => {
  const own = rank(["Lữ Bố Tư Mã Ý"], "lu bo")
  const related = rank(["Chiến Thần Thiên Hà"], "lu bo", { related: ["Lữ Bố"] })
  assert.equal(own, MATCH_RANK.start)
  assert.equal(related, MATCH_RANK.exact + MATCH_RANK.related)
})

test("the longer text answers last, and only when it holds the search as typed, starting a word", () => {
  assert.equal(rank(["Thương Xuyên Phá"], "hut mau", { text: "+10% Hút máu" }), MATCH_RANK.text)
  assert.equal(rank(["Thương Xuyên Phá"], "hut giap", { text: "+10% Hút máu" }), undefined)
  // Words found apart in a long text are not what was meant.
  assert.equal(rank(["Giáp Gaia"], "tro thu", { text: "Chịu sát thương trong 3 giây" }), undefined)
  assert.equal(rank(["Giáp Gaia"], "uong", { text: "Chịu sát thương" }), undefined)
  // Two letters find too much in a long text.
  assert.equal(rank(["Thương Xuyên Phá"], "ut", { text: "+10% Hút máu" }), undefined)
})

test("a search with no letter in it finds nothing", () => {
  assert.equal(searchQuery("  - "), undefined)
})

test("the part of a name a search matched is lit with the name's own accents", () => {
  assert.deepEqual(matchRanges("Raz", "ra"), [[0, 2]])
  const name = "Lữ Bố"
  assert.deepEqual(
    matchRanges(name, "lu bo").map(([start, end]) => name.slice(start, end)),
    ["Lữ Bố"],
  )
  assert.deepEqual(highlightParts("Điêu Thuyền", "dieu"), [
    { text: "Điêu", hit: true },
    { text: " Thuyền", hit: false },
  ])
})

test("a lit part keeps an accent written apart from its letter", () => {
  const decomposed = "thương".normalize("NFD")
  const [[start, end]] = matchRanges(decomposed, "thu")
  assert.equal(decomposed.slice(start, end), "thư".normalize("NFD"))
})

test("each word of a search is lit where it starts a word, and a search typed without spaces across them", () => {
  const name = "Kiếm Bão Tố"
  assert.deepEqual(
    matchRanges(name, "to bao").map(([start, end]) => name.slice(start, end)),
    ["Bão", "Tố"],
  )
  assert.deepEqual(
    matchRanges("Lữ Bố", "lubo").map(([start, end]) => "Lữ Bố".slice(start, end)),
    ["Lữ Bố"],
  )
})

test("a piece of a long text is cut around the first word found", () => {
  const text =
    "Sau khi tung chiêu, đòn đánh thường kế tiếp gây thêm sát thương phép và hồi máu cho bản thân theo phần trăm máu đã mất."
  const piece = snippet(text, "hoi mau", 50)
  assert.ok(piece.startsWith("…"))
  assert.ok(piece.includes("hồi máu"))
  assert.ok(piece.length <= 52)
  assert.equal(snippet("Ngắn gọn.", "gon"), "Ngắn gọn.")
})

const entry = (
  kind: string,
  name: string,
  extra: Partial<{ order: number; retired: boolean; related: string[] }> = {},
) => ({
  kind,
  name,
  order: extra.order ?? 0,
  retired: extra.retired,
  search: prepareSearchable({ names: [name], related: extra.related }),
})

test("results come best first, retired ones after those still in the game, then by order and name", () => {
  const ranked = rankEntries(
    [
      entry("item", "Kiếm Bão Tố", { retired: true }),
      entry("item", "Kiếm Muramasa", { order: 1 }),
      entry("item", "Kiếm Fafnir"),
      entry("hero", "Kiếm"),
    ],
    searchQuery("kiem")!,
    "vi-VN",
  )
  assert.deepEqual(
    ranked.map(({ entry }) => entry.name),
    ["Kiếm", "Kiếm Fafnir", "Kiếm Muramasa", "Kiếm Bão Tố"],
  )
})

test("slips of one letter are forgiven only when nothing answers as typed", () => {
  const entries = [entry("skin", "Rồng bé bự"), entry("item", "Song đao"), entry("hero", "Nakroth")]
  assert.deepEqual(
    rankEntries(entries, searchQuery("rong")!, "vi-VN").map(({ entry }) => entry.name),
    ["Rồng bé bự"],
  )
  assert.deepEqual(
    rankEntries(entries, searchQuery("nakrt")!, "vi-VN").map(({ entry }) => entry.name),
    ["Nakroth"],
  )
})

test("accents stop counting only when nothing answers with them, and then no slip is forgiven", () => {
  const entries = [entry("term", "Sát thương chuẩn"), entry("skill", "Chúa tể"), entry("hero", "Chuaa")]
  assert.deepEqual(
    rankEntries(entries, searchQuery("chúa")!, "vi-VN").map(({ entry }) => entry.name),
    ["Chúa tể"],
  )
  assert.deepEqual(
    rankEntries([entry("term", "Sát thương chuẩn")], searchQuery("chúa")!, "vi-VN").map(({ entry }) => entry.name),
    ["Sát thương chuẩn"],
  )
})

test("a search with accents is lit where the name carries them", () => {
  assert.deepEqual(matchRanges("Chuẩn chúa", "chúa"), [[6, 10]])
  assert.deepEqual(matchRanges("Chuẩn chúa", "chua"), [[0, 4]])
})

test("the kind of the page comes first only while one of its names answers", () => {
  const ranked = rankEntries(
    [
      entry("skin", "Rồng bé bự"),
      {
        ...entry("item", "Trượng bùng nổ"),
        search: prepareSearchable({ names: ["Trượng bùng nổ"], text: "Diện rộng" }),
      },
    ],
    searchQuery("rong")!,
    "vi-VN",
  )
  assert.deepEqual(
    groupResults(ranked, ["skin", "item"], { first: "item" }).map((group) => group.kind),
    ["skin", "item"],
  )
})

test("a kind with a worst rank is left out of looser matches", () => {
  const entries = [entry("filter", "Đi rừng"), entry("hero", "Arduin")]
  assert.deepEqual(
    rankEntries(entries, searchQuery("rung")!, "vi-VN", { worstRank: { filter: MATCH_RANK.words } }).map(
      ({ entry }) => entry.name,
    ),
    ["Đi rừng"],
  )
  assert.deepEqual(
    rankEntries(entries, searchQuery("ung")!, "vi-VN", { worstRank: { filter: MATCH_RANK.words } }).length,
    0,
  )
})

test("the kind of the page comes first, the quick filters last, the others by their best result", () => {
  const ranked = rankEntries(
    [
      entry("hero", "Lữ Bố"),
      entry("skin", "Chiến Thần", { related: ["Lữ Bố"] }),
      entry("filter", "Lữ Bố lọc"),
      entry("term", "Lũ bố trận"),
    ],
    searchQuery("lu bo")!,
    "vi-VN",
  )
  const kinds = ["hero", "skin", "item", "term"]
  assert.deepEqual(
    groupResults(ranked, kinds, { last: "filter" }).map((group) => group.kind),
    ["hero", "term", "skin", "filter"],
  )
  assert.deepEqual(
    groupResults(ranked, kinds, { first: "skin", last: "filter" }).map((group) => group.kind),
    ["skin", "hero", "term", "filter"],
  )
})

// The search as the Wiki runs it, over a small Wiki built the way `searchEntries` builds the real one.

type Locale = "vi-VN" | "en-US"

function wiki(locale: Locale = "vi-VN") {
  const t = (vi: string, en: string) => (locale === "en-US" ? en : vi)
  const list: IntentEntry[] = []
  const add = (
    entry: Omit<IntentEntry, "search" | "order"> & { names: string[]; related?: string[]; order?: number },
  ) => list.push({ ...entry, order: entry.order ?? 0, search: prepareSearchable(entry) })

  const heroes: [string, string, string[]][] = [
    ["Raz", "raz", ["Liên hoàn quyền", "Rising Uppercut"]],
    ["Nakroth", "nakroth", []],
    ["Murad", "murad", []],
    [t("Ngộ Không", "Wukong"), "wukong", []],
    ["Butterfly", "butterfly", []],
    ["Billow", "billow", ["Bước chân gió", "Wind Step"]],
  ]
  for (const [name, code, [skill, skillEnglish]] of heroes) {
    const build = buildPath(code)
    add({
      key: `hero:${code}`,
      kind: "hero",
      name,
      to: `/hero/${code}`,
      names: [name, code, ...(HERO_NICKNAMES[code] ?? [])],
      parts: {
        build: { name: t(`Build ${name}`, `${name} build`), to: build },
        arcana: { name: t(`Bảng ngọc ${name}`, `${name} arcana`), to: `${build}?part=arcana` },
        enchantments: { name: t(`Phù hiệu ${name}`, `${name} enchantments`), to: `${build}?part=enchantments` },
        spell: { name: t(`Phụ trợ ${name}`, `${name} talent`), to: `${build}?part=spell` },
        skins: { name: t(`Trang phục ${name}`, `${name} skins`), to: `/skins?hero=${code}` },
        videos: { name: t(`Video ${name}`, `${name} videos`), to: `/videos?hero=${code}` },
        guide: { name: t(`Hướng dẫn ${name}`, `${name} guides`), to: `/videos?hero=${code}&show=guide` },
        kit: { name: t(`Kỹ năng ${name}`, `${name} abilities`), to: `/hero/${code}#wiki-kit-title` },
      },
    })
    if (skill)
      add({
        key: `skill:${code}`,
        kind: "skill",
        name: t(skill, skillEnglish!),
        to: `/hero/${code}?skill=1#wiki-kit-title`,
        names: [t(skill, skillEnglish!)],
        related: [name, code, `${name} ${t("Chiêu 1", "Ability 1")}`, `${name} skill 1`, `${name} chieu 1`],
      })
  }

  const skins: [string, string, string, string][] = [
    ["Raz", "Quyền Vương", "sss-vn-1", "raz"],
    ["Raz", "Võ sĩ đường phố", "s-plus-huu-han-vn-2", "raz"],
    ["Raz", "Học viện", "a-vn-1", "raz"],
    [t("Ngộ Không", "Wukong"), "Tề Thiên Võ Thánh", "ss-vn-1", "wukong"],
    ["Butterfly", "Candy Bear", "s-vn-1", "butterfly"],
    ["Murad", "Gánh anh đến cùng", "s-vn-2", "murad"],
    ["Nakroth", "Đầu bếp hoàng cung", "s-vn-3", "nakroth"],
    ["Nakroth", "The Flash", "sss-vn-2", "nakroth"],
  ]
  for (const [hero, name, rarity, code] of skins) {
    const letters = rarity.startsWith("sss")
      ? "SSS"
      : rarity.startsWith("ss")
        ? "SS"
        : rarity.startsWith("s-plus")
          ? "S+"
          : rarity[0]!.toUpperCase()
    const limited = rarity.includes(LIMITED_SKIN_CODE) ? SKIN_TIER_WORDS.limited : []
    add({
      key: `skin:${code}:${name}`,
      kind: "skin",
      name,
      to: `/skins?hero=${code}`,
      names: [name],
      related: [hero, `${hero} ${name}`, code, [hero, ...SKIN_TIER_WORDS.tier, letters, ...limited].join(" ")],
    })
  }

  const items: [string, string, string, number, boolean][] = [
    ["Khiên thần lực", "Aegis", "khien-than-luc", 0, false],
    ["Giày hộ vệ", "Gilded Greaves", "giay-ho-ve", 0, false],
    ["Kiếm Muramasa", "Muramasa", "kiem-muramasa", 0, false],
    ["Thương Xuyên Phá", "Spear of Longinus", "thuong-xuyen-pha", 0, true],
  ]
  for (const [vi, en, code, order, changed] of items) {
    const name = t(vi, en)
    const boots = ITEM_NAME_WORDS.flatMap(({ word, also }) => (vi.toLowerCase().split(" ").includes(word) ? also : []))
    add({
      key: `item:${code}`,
      kind: "item",
      name,
      to: `/warehouse/items/${code}`,
      names: [name, code, ...[vi, en].filter((other) => other !== name), ...boots],
      order,
      news: changed ? ["items", "changes"] : undefined,
    })
  }
  for (const [vi, en, code] of [
    ["Tốc biến", "Flicker", "toc-bien"],
    ["Trừng trị", "Punish", "trung-tri"],
  ] as const) {
    const name = t(vi, en)
    add({
      key: `spell:${code}`,
      kind: "spell",
      name,
      to: `/warehouse/spells/${code}`,
      names: [name, code, ...[vi, en].filter((other) => other !== name), ...(SPELL_WORDS[code] ?? [])],
    })
  }

  for (const [day, month, year, ordinal] of [
    ["10", "12", "2026", 50],
    ["26", "11", "2026", 49],
    ["10", "12", "2025", 30],
    ["24", "04", "2024", 10],
  ] as const) {
    const days = [`${day}/${month}/${year}`, `${day}/${month}`, `${+day}/${+month}`]
    add({
      key: `update:${year}-${month}-${day}`,
      kind: "update",
      name: t(`Cập nhật ${days[0]}`, `Update ${days[0]}`),
      to: `/updates/${year}-${month}-${day}`,
      names: ["", ...days, `${year}-${month}-${day}`],
      related: [t("Cập nhật", "Update")],
      order: -ordinal,
    })
  }

  const sections: [string, string, string, SearchSection?][] = [
    ["heroes", "Tướng", "Heroes", "heroes"],
    ["skins", "Trang phục", "Skins", "skins"],
    ["items", "Trang bị", "Equipment", "items"],
    ["arcana", "Bảng ngọc", "Arcana"],
    ["builds", "Build", "Builds"],
    ["updates", "Ghi chú cập nhật", "Patch notes", "updates"],
  ]
  for (const [key, vi, en, section] of sections)
    add({
      key: `page:${key}`,
      kind: "page",
      name: t(vi, en),
      to: `/${key}`,
      names: [vi, en, ...(SECTION_WORDS[key] ?? [])],
      section,
    })
  add({
    key: "page:test-server",
    kind: "page",
    name: t("Máy chủ thử nghiệm", "Test server"),
    to: "/updates/test-server",
    names: ["Máy chủ thử nghiệm", "Test server", ...(SECTION_WORDS.testServer ?? [])],
    order: 1,
    section: "testServer",
  })

  const filters: [string, string, string, readonly string[]][] = [
    ["hero-role-MARKSMAN", "Xạ thủ", "Marksman", ROLE_WORDS.MARKSMAN ?? []],
    ["hero-role-SUPPORT", "Trợ thủ", "Support", ROLE_WORDS.SUPPORT ?? []],
    ["hero-position-TOP", "Đường Caesar", "Dark Slayer lane", ["Caesar", "Slayer", ...(LANE_WORDS.TOP ?? [])]],
    ["hero-position-JUNGLE", "Đi rừng", "Jungle", LANE_WORDS.JUNGLE ?? []],
    ["hero-position-MID", "Đường giữa", "Mid lane", ["Giữa", "Mid", ...(LANE_WORDS.MID ?? [])]],
    ["hero-position-DRAGON", "Đường Rồng", "Abyssal Dragon lane", ["Rồng", "Dragon", ...(LANE_WORDS.DRAGON ?? [])]],
    ["hero-position-SUPPORT", "Hỗ trợ", "Support", ["Roam", ...(LANE_WORDS.SUPPORT ?? [])]],
    ["skin-tier-sss", "Bậc SSS", "SSS tier", ["SSS", "bac SSS", "SSS tier"]],
    ["items-pierce", "Xuyên giáp", "Pierce", STAT_WORDS.pierce ?? []],
  ]
  for (const [key, vi, en, words] of filters)
    add({ key: `filter:${key}`, kind: "filter", name: t(vi, en), to: `/${key}`, names: [vi, en, ...words] })
  add({
    key: "filter:hero-newest",
    kind: "filter",
    name: t("Tướng mới ra", "Newest heroes"),
    to: "/hero?sort=release",
    names: [t("Tướng mới ra", "Newest heroes")],
    news: ["heroes"],
  })
  add({
    key: "filter:hero-changed-CHANGED",
    kind: "filter",
    name: t("Đổi ở bản này", "Changed in this version"),
    to: "/hero?changed=CHANGED",
    names: ["Đổi ở bản này", "Changed in this version", "Mới đổi", "Changed"],
    order: 1,
    news: ["heroes", "changes"],
  })
  add({
    key: "filter:skin-newest",
    kind: "filter",
    name: t("Trang phục mới ra", "Newest skins"),
    to: "/skins?sort=release",
    names: [t("Trang phục mới ra", "Newest skins")],
    order: 2,
    news: ["skins"],
  })
  return list
}

const KINDS = ["hero", "skin", "skill", "item", "enchantment", "arcana", "spell", "mode", "term", "update", "page"]
const WIKI = { "vi-VN": wiki("vi-VN"), "en-US": wiki("en-US") }

/** What the Wiki's search shows for a search: the card of the best answer, every result in order, the kinds in order. */
function find(search: string, locale: Locale = "vi-VN") {
  const findings = searchFindings(WIKI[locale], search, locale, {
    worstRank: { page: MATCH_RANK.words, filter: MATCH_RANK.words },
    kinds: KINDS,
  })
  return {
    top: findings.top?.name,
    to: findings.top?.to,
    names: findings.ranked.map(({ entry }) => entry.name),
    kinds: findings.groups.map(({ kind }) => kind),
  }
}

test("other words for a section find it: update, patch, items, beta, the test server with its usual slips", () => {
  assert.equal(find("items").top, "Trang bị")
  assert.equal(find("item").top, "Trang bị")
  assert.equal(find("items", "en-US").top, "Equipment")
  assert.equal(find("patch notes").top, "Ghi chú cập nhật")
  for (const search of [
    "beta",
    "server thử nghiệm",
    "sever thử nghiệm",
    "sever thu nghiem",
    "máy chủ thử nghiệm",
    "test server",
  ])
    assert.equal(find(search).top, "Máy chủ thử nghiệm", search)
})

test("a search for an update finds the newest patch first, then the others newest first", () => {
  for (const search of ["update", "updates", "cập nhật", "cap nhat", "patch", "latest patch", "bản cập nhật"])
    assert.equal(find(search).top, "Cập nhật 10/12/2026", search)
  assert.deepEqual(
    find("cập nhật").names.filter((name) => name.startsWith("Cập nhật ")),
    ["Cập nhật 10/12/2026", "Cập nhật 26/11/2026", "Cập nhật 10/12/2025", "Cập nhật 24/04/2024"],
  )
  assert.equal(find("update", "en-US").top, "Update 10/12/2026")
})

test("a patch is found by its date typed with the word for an update", () => {
  assert.equal(find("cập nhật 10/12").top, "Cập nhật 10/12/2026")
  assert.deepEqual(find("cập nhật 10/12").names.slice(0, 2), ["Cập nhật 10/12/2026", "Cập nhật 10/12/2025"])
  assert.equal(find("update 10/12/2026").top, "Cập nhật 10/12/2026")
  assert.equal(find("update 10/12/2025").top, "Cập nhật 10/12/2025")
  assert.equal(find("patch 10.12").top, "Cập nhật 10/12/2026")
  assert.equal(find("cập nhật 26/11").top, "Cập nhật 26/11/2026")
})

test("new, latest and beta put the test server, the newest patch and what it changed first", () => {
  assert.deepEqual(find("items new beta update").names.slice(0, 3), [
    "Máy chủ thử nghiệm",
    "Cập nhật 10/12/2026",
    "Thương Xuyên Phá",
  ])
  assert.ok(find("items new beta update").names.includes("Trang bị"))
  assert.deepEqual(find("beta").names.slice(0, 2), ["Máy chủ thử nghiệm", "Cập nhật 10/12/2026"])
  assert.ok(!find("beta").names.includes("Candy Bear"))
  assert.deepEqual(find("trang bị mới").names.slice(0, 2), ["Thương Xuyên Phá", "Cập nhật 10/12/2026"])
  assert.equal(find("trang bị mới").top, undefined)
  assert.deepEqual(find("tướng mới").names.slice(0, 2), ["Tướng mới ra", "Đổi ở bản này"])
  assert.equal(find("tướng mới").kinds[0], "filter")
  assert.ok(!find("tướng mới").names.includes("Bước chân gió"))
  assert.equal(find("tuong moi").names[0], "Tướng mới ra")
  assert.equal(find("skin mới").names[0], "Trang phục mới ra")
  assert.equal(find("new skins", "en-US").names[0], "Newest skins")
  assert.equal(find("nerf").names[0], "Đổi ở bản này")
  assert.deepEqual(find("nerf raz").names.slice(0, 2), ["Raz", "Cập nhật 10/12/2026"])
  assert.equal(find("buff raz").top, "Raz")
})

test("a hero's name with a part of its pages opens that part first", () => {
  const opens = (search: string, locale: Locale = "vi-VN") => {
    const { top, to } = find(search, locale)
    return [top, to]
  }
  assert.deepEqual(opens("build raz"), ["Build Raz", "/warehouse/builds/raz"])
  assert.deepEqual(opens("raz build"), ["Build Raz", "/warehouse/builds/raz"])
  assert.deepEqual(opens("lên đồ raz"), ["Build Raz", "/warehouse/builds/raz"])
  assert.deepEqual(opens("len do raz"), ["Build Raz", "/warehouse/builds/raz"])
  assert.deepEqual(opens("bảng ngọc raz"), ["Bảng ngọc Raz", "/warehouse/builds/raz?part=arcana"])
  assert.deepEqual(opens("ngọc raz"), ["Bảng ngọc Raz", "/warehouse/builds/raz?part=arcana"])
  assert.deepEqual(opens("phù hiệu raz"), ["Phù hiệu Raz", "/warehouse/builds/raz?part=enchantments"])
  assert.deepEqual(opens("phụ trợ raz"), ["Phụ trợ Raz", "/warehouse/builds/raz?part=spell"])
  assert.deepEqual(opens("skin raz"), ["Trang phục Raz", "/skins?hero=raz"])
  assert.deepEqual(opens("trang phục raz"), ["Trang phục Raz", "/skins?hero=raz"])
  assert.deepEqual(opens("video raz"), ["Video Raz", "/videos?hero=raz"])
  assert.deepEqual(opens("combo raz"), ["Hướng dẫn Raz", "/videos?hero=raz&show=guide"])
  assert.deepEqual(opens("kỹ năng raz"), ["Kỹ năng Raz", "/hero/raz#wiki-kit-title"])
  assert.deepEqual(opens("raz skin", "en-US"), ["Raz skins", "/skins?hero=raz"])
  assert.deepEqual(opens("build nakorth"), ["Build Nakroth", "/warehouse/builds/nakroth"])
  // Then the hero's results of that kind.
  assert.deepEqual(find("skin raz").kinds.slice(0, 2), ["hero", "skin"])
  assert.deepEqual(find("kỹ năng raz").kinds.slice(0, 2), ["hero", "skill"])
  assert.ok(!find("raz skin", "en-US").names.slice(0, 3).includes("Rising Uppercut"))
})

test("a word players use as it is is never taken for a slip of another", () => {
  assert.equal(find("skin").top, "Trang phục")
  assert.ok(!find("beta").names.includes("Candy Bear"))
  assert.ok(!nearWord("beta", "bear"))
  assert.ok(!find("gank").names.includes("Gánh anh đến cùng"))
  assert.ok(!find("đấu hạng").names.includes("Đầu bếp hoàng cung"))
  assert.ok(!find("tết").names.includes("Tề Thiên Võ Thánh"))
  // A slip in a long enough word is still forgiven.
  assert.equal(find("nakorth").names[0], "Nakroth")
  assert.equal(find("nakrt").names[0], "Nakroth")
  assert.equal(find("murd").names[0], "Murad")
})

test("a short word is forgiven less: four letters only for a letter changed, never a shorter start", () => {
  assert.ok(nearWord("mura", "murad"))
  assert.ok(nearWord("murd", "murad"))
  assert.ok(!nearWord("beta", "bea"))
  assert.ok(!nearWord("razz", "raz"))
  assert.ok(!nearWord("urad", "murad"))
  assert.ok(nearWord("nakrth", "nakroth"))
  assert.ok(nearWord("valhen", "valhein"))
})

test("the words players use find what they mean: nicknames, lanes, roles, talents, items and stats", () => {
  assert.equal(find("khỉ").top, "Ngộ Không")
  assert.ok(!find("khỉ").names.includes("Khiên thần lực"))
  assert.equal(find("bướm").top, "Butterfly")
  for (const [search, filter] of [
    ["rừng", "Đi rừng"],
    ["rung", "Đi rừng"],
    ["xạ thủ", "Xạ thủ"],
    ["ad", "Xạ thủ"],
    ["adc", "Xạ thủ"],
    ["sp", "Trợ thủ"],
    ["sup", "Trợ thủ"],
    ["top", "Đường Caesar"],
    ["mid", "Đường giữa"],
    ["armor pen", "Xuyên giáp"],
  ]) {
    const found = find(search!)
    assert.equal(found.kinds[0], "filter", search)
    assert.ok(found.names.slice(0, 2).includes(filter!), search)
    // A quick filter that answers better takes the place of the best answer's card.
    assert.equal(found.top, undefined, search)
  }
  assert.ok(find("ad").names.slice(0, 2).includes("Đường Rồng"))
  assert.equal(find("flash").top, "Tốc biến")
  assert.equal(find("flicker").top, "Tốc biến")
  assert.equal(find("smite").top, "Trừng trị")
  assert.equal(find("smite", "en-US").top, "Punish")
  assert.equal(find("boots").top, "Giày hộ vệ")
})

test("a skin is found by its tier with its hero, and by the word of a limited skin", () => {
  assert.deepEqual(find("bậc sss raz").names, ["Quyền Vương"])
  assert.deepEqual(find("raz sss").names.slice(0, 1), ["Quyền Vương"])
  const tier = find("skin sss")
  assert.equal(tier.kinds[0], "filter")
  assert.equal(tier.names[0], "Bậc SSS")
  assert.ok(tier.names.includes("Quyền Vương") && tier.names.includes("The Flash"))
  assert.deepEqual(find("hữu hạn").names, ["Võ sĩ đường phố"])
  assert.deepEqual(find("huu han").names, ["Võ sĩ đường phố"])
})

test("the words of a search are read whole, with their accents, the longest phrase first", () => {
  const intent = (search: string) => {
    const { means, rest } = readIntent(searchQuery(search)!)
    return [means, rest?.folded]
  }
  assert.deepEqual(intent("bảng ngọc raz"), [["arcana"], "raz"])
  assert.deepEqual(intent("cập nhật 10/12"), [["update"], "10 12"])
  assert.deepEqual(intent("patch notes"), [[], undefined])
  // A word typed with other accents than the phrase's is another word, not "new".
  assert.deepEqual(intent("môi"), [[], "moi"])
  assert.deepEqual(intent("moi"), [["new"], undefined])
})
