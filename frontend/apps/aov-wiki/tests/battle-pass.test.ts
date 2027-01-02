import assert from "node:assert/strict"
import { test } from "node:test"
import type { LibraryVideo } from "@aov/ui/lib/video-library"
import {
  passDays,
  passNameOf,
  passNumberOf,
  passOpenMonth,
  passLeadHero,
  passShowcase,
  passVideoKind,
  passYear,
  seasonDays,
  readBattlePasses,
  shownSkins,
  titleCase,
  type PassSkin,
} from "../src/lib/battle-pass.ts"
import {
  PASS_SEASONS,
  RETIRED_PASS_SKINS,
  retiredPassSkin,
  type PassSeasonRow,
} from "../src/lib/battle-pass-seasons.ts"

const CHANNEL = { id: "c", title: "Garena Liên Quân Mobile", handle: null, avatarUrl: null, pageCode: null, url: "" }

function video(id: string, title: string, publishedAt: string, extra: Partial<LibraryVideo> = {}): LibraryVideo {
  return {
    id,
    form: "VIDEO",
    category: "SKIN",
    title,
    publishedAt,
    durationSeconds: 60,
    viewCount: null,
    heroIds: [],
    games: [],
    channel: CHANNEL,
    ...extra,
  }
}

const skin = (heroId: string, name: string, badge?: string): PassSkin => ({
  heroId,
  skinKey: `${heroId}-${name}`,
  name,
  badge: badge ? { code: badge } : null,
})

test("a title names its pass by number, by season, in roman numerals or as SSM", () => {
  assert.equal(passNumberOf("👑 TỔNG HỢP QUÀ | SỔ SỨ MỆNH 95: KHẾ ƯỚC HOÀNG GIA 👑"), 95)
  assert.equal(passNumberOf("Phim Kỹ Xảo | Sổ Sứ Mệnh mùa 40 - Đại Tiệc Bãi Biển"), 40)
  assert.equal(passNumberOf("Nhận Maloch Đại Tướng Robot siêu dễ với Sổ Sứ Mệnh mùa III"), 3)
  assert.equal(passNumberOf("🔴 HIỆU ỨNG CHIÊU THỨC: RAZ | SSM 91 - APL 2026"), 91)
  assert.equal(passNumberOf("Phận làm trai, vợ nói thì phải nghe ngay biết chưa! #RevSSM62Camp"), 62)
  assert.equal(passNumberOf("Sổ Sứ Mệnh Trăng Khuyết Mùa 23 Có Gì ? - Garena Liên Quân Mobile"), 23)
})

test("a level of the pass or a title without a number names no pass", () => {
  assert.equal(passNumberOf("[Trailer] Lindis nữ vương pháo hoa - Sổ sứ mệnh cấp 60 - Garena Liên Quân Mobile"), null)
  assert.equal(passNumberOf("Bạn có biết - SỔ SỨ MỆNH Liên Quân là gì?"), null)
})

test("the pass's name is the phrase after its number, up to the next part of the title", () => {
  assert.equal(passNameOf("👑 TỔNG HỢP QUÀ | SỔ SỨ MỆNH 95: KHẾ ƯỚC HOÀNG GIA 👑"), "KHẾ ƯỚC HOÀNG GIA")
  assert.equal(
    passNameOf("🔥 HIỆU ỨNG CHIÊU THỨC | SỔ SỨ MỆNH 96: AIC 2026 - STUART ĐẠI CHIẾN ĐỈNH CAO 🔥"),
    "AIC 2026",
  )
  assert.equal(passNameOf("🩸 GRAPHIC TRAILER - SỔ SỨ MỆNH 96 - AIC 2026 CÓ GÌ?🩸"), "AIC 2026")
  assert.equal(
    passNameOf("Sổ sứ mệnh 61: Tiệc trà trong mơ - Prologue video - Garena Liên Quân Mobile"),
    "Tiệc trà trong mơ",
  )
  assert.equal(passNameOf("Phim kỹ xảo |  LAM HẢI GIAI NHÂN - Sổ Sứ Mệnh 47"), "LAM HẢI GIAI NHÂN")
  // The game's name or a bar between the number and the name, and the oldest titles' name before "mua" (season).
  assert.equal(passNameOf("Sổ Sứ Mệnh 36 Liên Quân | Biệt Đội X-Mas Có Gì?"), "Biệt Đội X-Mas")
  assert.equal(passNameOf("TRAILER SỔ SỨ MỆNH 27 | Điệp vụ tuyệt mật - Garena Liên Quân Mobile"), "Điệp vụ tuyệt mật")
  assert.equal(passNameOf("Sổ Sứ Mệnh Trăng Khuyết Mùa 23 Có Gì ? - Garena Liên Quân Mobile"), "Trăng Khuyết")
})

test("questions, episodes and calls to buy are not names", () => {
  assert.equal(passNameOf("🩸 GRAPHIC TRAILER - SỔ SỨ MỆNH 94 CÓ GÌ? 🩸"), null)
  assert.equal(passNameOf("🎧 TRUYỆN AUDIO | SỔ SỨ MỆNH 94 - TẬP 3: ĐÊM TRĂNG RẰM 🌕"), null)
  assert.equal(passNameOf("SỔ SỨ MỆNH 15 | NHẬN NGAY BỘ ĐÔI ĐẶC VỤ SIÊU NGẦU - Garena Liên Quân Mobile"), null)
})

test("a name in capitals is set in title case and keeps its acronyms", () => {
  assert.equal(titleCase("KHẾ ƯỚC HOÀNG GIA"), "Khế Ước Hoàng Gia")
  assert.equal(titleCase("AIC 2026"), "AIC 2026")
  assert.equal(titleCase("Tiệc trà trong mơ"), "Tiệc trà trong mơ")
})

test("a title says what its video shows", () => {
  assert.equal(passVideoKind("🩸 PHIM KỸ XẢO | SỔ SỨ MỆNH 94: OÁN NỮ TAI ƯƠNG 🩸"), "film")
  assert.equal(passVideoKind("⚔️ PHIM KĨ XẢO | SỔ SỨ MỆNH 81 - CHIẾN VỆ CẨM Y ⚔️"), "film")
  assert.equal(passVideoKind("👑 INGAME TRAILER | SỔ SỨ MỆNH 95: KHẾ ƯỚC HOÀNG GIA ⚔️"), "trailer")
  assert.equal(passVideoKind("⚔️ HIỆU ỨNG CHIÊU THỨC | SỔ SỨ MỆNH 94 - TACHI ĐAO KHÁCH TRỪ YÊU ⚔️"), "effects")
  assert.equal(passVideoKind("👑 TỔNG HỢP QUÀ | SỔ SỨ MỆNH 95: KHẾ ƯỚC HOÀNG GIA 👑"), "rewards")
  assert.equal(passVideoKind("🎧 TRUYỆN AUDIO | SỔ SỨ MỆNH 94 - TẬP 2: KẺ BỊ NHẮM TỚI 🩸"), "story")
  assert.equal(passVideoKind("Sổ Sứ Mệnh 62 có gì?"), "trailer")
})

test("passes come newest first, each named by what its film and trailers agree on, with the film leading", () => {
  const book = readBattlePasses(
    [
      video("a", "🎧 TRUYỆN AUDIO | SỔ SỨ MỆNH 94 - TẬP 3: ĐÊM TRĂNG RẰM 🌕", "2026-09-26T10:00:00Z"),
      video("b", "🩸 INGAME TRAILER | SỔ SỨ MỆNH 94 - OÁN NỮ TAI ƯƠNG 🩸", "2026-09-25T10:00:00Z"),
      video("c", "🩸 PHIM KỸ XẢO | SỔ SỨ MỆNH 94: OÁN NỮ TAI ƯƠNG 🩸", "2026-09-21T10:00:00Z"),
      video("d", "♨️ HIỆU ỨNG CHIÊU THỨC | SỔ SỨ MỆNH 92 - TAARA HUYẾT NỘ CẤM VỆ ♨️", "2026-07-25T10:00:00Z"),
      video("e", "Chaugnar trước Sổ Sứ Mệnh 85", "2025-12-26T10:00:00Z", { form: "SHORT" }),
    ],
    [],
  )
  assert.deepEqual(
    book.passes.map((pass) => pass.number),
    [94, 92, 85],
  )
  const [latest, middle] = book.passes
  assert.equal(latest!.name, "Oán Nữ Tai Ương")
  assert.equal(latest!.firstAt, "2026-09-21T10:00:00Z")
  assert.deepEqual(
    latest!.videos.map((row) => row.video.id),
    ["c", "b", "a"],
  )
  // One skin video alone does not name its pass: its title names the skin.
  assert.equal(middle!.name, null)
  assert.deepEqual(
    book.passes[2]!.shorts.map((row) => row.id),
    ["e"],
  )
})

test("a title that names a pass by its name alone files with that pass; one about passes in general stays apart", () => {
  const book = readBattlePasses(
    [
      video("a", "⚔️ PHIM KỸ XẢO | SỔ SỨ MỆNH 91 - APL 2026 ⚔️", "2026-06-20T10:00:00Z"),
      video("b", 'SỔ SỨ MỆNH "APL 2026" - TIẾP SỨC CHO NHÀ ĐKVĐ APL | OFFICIAL TRAILER #2', "2026-06-23T10:00:00Z"),
      video("c", "Bạn có biết - SỔ SỨ MỆNH Liên Quân là gì?", "2021-11-23T10:00:00Z"),
      video("d", "Được chia doanh thu SSM APL 2026 tuyển thủ sẽ làm gì?", "2026-06-24T10:00:00Z"),
    ],
    [],
  )
  assert.deepEqual(book.passes[0]!.videos.map((row) => row.video.id).sort(), ["a", "b", "d"])
  assert.deepEqual(
    book.about.map((row) => row.id),
    ["c"],
  )
})

test("a pass's skins are the ones its label names, else the ones its titles name beside their hero", () => {
  const skins = [
    skin("astrid", "Nữ Hoàng Bất Bại", "so-su-menh-95-vn-1"),
    skin("ming", "Đại học giả", "so-su-menh-95-vn-1"),
    skin("veera", "Đánh cắp trái tim", "s-plus-vn-2"),
    skin("arum", "Bạn muốn hẹn hò?", "s-plus-huu-han-vn-3"),
    skin("arum", "Thần phong Thống lĩnh", "so-su-menh-69-vn-1"),
  ]
  const book = readBattlePasses(
    [
      video("a", "👑 INGAME TRAILER | SỔ SỨ MỆNH 95: KHẾ ƯỚC HOÀNG GIA ⚔️", "2026-10-27T10:00:00Z"),
      video("b", "HIỆU ỨNG CHIÊU THỨC VEERA ĐÁNH CẮP TRÁI TIM | SỔ SỨ MỆNH 50", "2023-01-25T10:00:00Z", {
        heroIds: ["veera"],
      }),
      video("c", "HIỆU ỨNG CHIÊU THỨC ARUM BẠN MUỐN HẸN HÒ? | SỔ SỨ MỆNH 50", "2023-01-25T11:00:00Z", {
        heroIds: ["arum"],
      }),
    ],
    skins,
  )
  const [p95, p69, p50] = book.passes
  assert.equal(p95!.skinsFrom, "label")
  assert.deepEqual(
    p95!.skins.map((row) => row.name),
    ["Nữ Hoàng Bất Bại", "Đại học giả"],
  )
  // A pass known only from a label still has its page.
  assert.equal(p69!.number, 69)
  assert.equal(p69!.firstAt, null)
  assert.equal(p50!.skinsFrom, "titles")
  assert.deepEqual(p50!.skins.map((row) => row.name).sort(), ["Bạn muốn hẹn hò?", "Đánh cắp trái tim"])
})

test("the film's name wins over a trailer's, and a video both channels posted shows once", () => {
  const book = readBattlePasses(
    [
      video(
        "a",
        "🦸 PHIM KỸ XẢO | SỔ SỨ MỆNH 65 - BIỆT ĐỘI DẠ ƯNG 🦸 - Garena Liên Quân Mobile",
        "2024-04-22T10:00:00Z",
      ),
      video("b", "🦸 INGAME TRAILER SỔ SỨ MỆNH 65: GRAKK AOI MULTIVERSE 🦸", "2024-04-25T10:00:00Z"),
      video("c", "PHIM KỸ XẢO | SỔ SỨ MỆNH 65 - BIỆT ĐỘI DẠ ƯNG", "2024-04-22T11:00:00Z", { viewCount: 9 }),
    ],
    [],
  )
  const [pass] = book.passes
  assert.equal(pass!.name, "Biệt Đội Dạ Ưng")
  assert.deepEqual(
    pass!.videos.map((row) => row.video.id),
    ["c", "b"],
  )
})

const season = (number: number, extra: Partial<PassSeasonRow> = {}): PassSeasonRow => ({
  number,
  from: "2026-11-01",
  to: "2026-11-30",
  rewards: [],
  picks: [],
  wheel: [],
  ...extra,
})

test("a pass's rewards come from its season by level, then any labelled skin the season leaves out", () => {
  const astrid = skin("astrid", "Nu Hoang Bat Bai", "so-su-menh-95-vn-1")
  const ming = skin("ming", "Dai hoc gia", "so-su-menh-95-vn-1")
  const extra = skin("qi", "Extra", "so-su-menh-95-vn-1")
  const book = readBattlePasses(
    [video("a", "PHIM KỸ XẢO | SỔ SỨ MỆNH 95: KHẾ ƯỚC HOÀNG GIA", "2026-10-28T12:00:00Z")],
    [astrid, extra, ming],
    [
      season(95, {
        rewards: [
          [60, astrid.skinKey],
          [1, ming.skinKey],
        ],
      }),
    ],
  )
  const pass = book.passes[0]!
  assert.deepEqual(
    pass.season?.rewards.map((row) => row.level),
    [1, 60],
  )
  assert.deepEqual(
    pass.skins.map((row) => row.name),
    ["Dai hoc gia", "Nu Hoang Bat Bai", "Extra"],
  )
  assert.equal(pass.skinsFrom, "season")
})

test("a season reference names a hero, a skin the Wiki lacks, or a Wiki skin; an unknown key is left out", () => {
  const wisp = skin("wisp", "Tieu Ronin")
  const book = readBattlePasses(
    [],
    [wisp],
    [
      season(96, {
        from: "2026-12-01",
        to: "2027-01-13",
        rewards: [[1, "xeniel|Đại chiến đỉnh cao"]],
        picks: [[10, ["hero:toro", "hero:d-arcy"]]],
        wheel: [wisp.skinKey, "gone-skin-1"],
      }),
    ],
  )
  const pass = book.passes[0]!
  assert.deepEqual(pass.season?.rewards[0]?.prize, { kind: "missing", heroCode: "xeniel", name: "Đại chiến đỉnh cao" })
  assert.deepEqual(pass.season?.picks[0]?.prizes, [
    { kind: "hero", heroCode: "toro" },
    { kind: "hero", heroCode: "d-arcy" },
  ])
  assert.deepEqual(pass.season?.wheel, [{ kind: "skin", skin: wisp }])
  assert.deepEqual(pass.skins, [])
})

const reward = (level: number, { skinKey }: PassSkin) => [level, skinKey] as const

test("a pass is shown by its highest reward first, then its lower ones and its other skins", () => {
  const low = skin("ming", "Low")
  const high = skin("astrid", "High")
  const other = skin("qi", "Other", "so-su-menh-95-vn-1")
  const { passes } = readBattlePasses(
    [],
    [other, low, high],
    [season(95, { rewards: [reward(1, low), reward(60, high)] })],
  )
  assert.deepEqual(shownSkins(passShowcase(passes[0]!)), [high, low, other])
})

test("a hero leads the pass whose highest level gave one, ahead of the skins below it", () => {
  const low = skin("arthur", "Low")
  const { passes } = readBattlePasses([], [low], [season(2, { rewards: [reward(1, low), [60, "hero:riktor"]] })])
  assert.deepEqual(passShowcase(passes[0]!), [
    { kind: "hero", heroCode: "riktor" },
    { kind: "skin", skin: low },
  ])
  assert.equal(passLeadHero(passes[0]!), "riktor")
})

test("a hero given below the highest level stays out of what stands for a pass", () => {
  const low = skin("hayate", "Low")
  const high = skin("omen", "High")
  const { passes } = readBattlePasses(
    [],
    [low, high],
    [season(5, { rewards: [reward(1, low), [30, "hero:hayate"], reward(60, high)] })],
  )
  assert.deepEqual(shownSkins(passShowcase(passes[0]!)), [high, low])
  assert.equal(passLeadHero(passes[0]!), null)
})

test("a pass that offered earlier skins again lists them by level, the highest level and the newest pass first", () => {
  const [low63, high63, low64, high64, high65] = ["a", "b", "c", "d", "e"].map((hero) => skin(hero, hero)) as [
    PassSkin,
    PassSkin,
    PassSkin,
    PassSkin,
    PassSkin,
  ]
  const { passes } = readBattlePasses(
    [],
    [low63, high63, low64, high64, high65],
    [
      season(63, { rewards: [reward(1, low63), reward(60, high63)] }),
      season(64, { rewards: [reward(1, low64), reward(60, high64)] }),
      season(65, { rewards: [reward(60, high65)] }),
      season(74, { again: [63, 64] }),
    ],
  )
  const pass = passes[0]!
  assert.deepEqual(pass.season?.again, {
    from: 63,
    to: 64,
    levels: [
      {
        level: 60,
        skins: [
          { pass: 64, skin: high64 },
          { pass: 63, skin: high63 },
        ],
      },
      {
        level: 1,
        skins: [
          { pass: 64, skin: low64 },
          { pass: 63, skin: low63 },
        ],
      },
    ],
  })
  assert.deepEqual(shownSkins(passShowcase(pass)), [high64, high63, low64, low63])
  assert.deepEqual(pass.skins, [], "the skins stay those of the passes that gave them first")
})

test("every pass in the season lists has rewards of its own or names the passes it repeats", () => {
  const empty = PASS_SEASONS.filter((row) => !row.rewards.length && !row.again).map((row) => row.number)
  assert.deepEqual(empty, [])
})

test("a pass the season lists have but no video names still appears, filed under the year it opened", () => {
  const book = readBattlePasses([], [], [season(1, { from: "2018-09-03", to: "2018-10-28" })])
  assert.deepEqual(
    book.passes.map((pass) => pass.number),
    [1],
  )
  assert.equal(passYear(book.passes[0]!), 2018)
})

test("a pass's days read as the lists write them, with the year once unless it changes", () => {
  assert.equal(passDays("2026-11-01", "2026-11-30", "vi-VN"), "01/11 – 30/11/2026")
  assert.equal(passDays("2026-12-01", "2027-01-13", "vi-VN"), "01/12/2026 – 13/01/2027")
  assert.equal(passDays("2026-11-01", "2026-11-30", "en-US"), "Nov 1 – Nov 30, 2026")
  assert.equal(passDays("2026-12-01", "2027-01-13", "en-US"), "Dec 1, 2026 – Jan 13, 2027")
  assert.equal(passOpenMonth("2026-01-01", "vi-VN"), "01/2026")
  assert.equal(passOpenMonth("2026-01-01", "en-US"), "Jan 2026")
})

test("a pass another market opens first says whose days it shows; the VN server's own days name no market", () => {
  const market = { code: "TW", source: "https://moba.garena.tw/news/show/5824" } as const
  const { passes } = readBattlePasses(
    [],
    [],
    [season(96), season(97, { from: "2027-01-06", to: "2027-01-31", market })],
  )
  const [first, home] = passes.map((pass) => pass.season!)
  assert.deepEqual(first!.market, market)
  assert.equal(seasonDays(first!, "vi-VN"), "06/01 – 31/01/2027 (Đài Loan)")
  assert.equal(seasonDays(first!, "en-US"), "Jan 6 – Jan 31, 2027 (Taiwan)")
  assert.equal(home!.market, null)
  assert.equal(seasonDays(home!, "vi-VN"), "01/11 – 30/11/2026")
})

test("each skin of a hero that left the game is a prize of some pass, and is found by the prize's hero and name", () => {
  const references = new Set(
    PASS_SEASONS.flatMap((row) => [
      ...row.rewards.map(([, reference]) => reference),
      ...row.picks.flatMap(([, references]) => references),
      ...row.wheel,
    ]),
  )
  for (const [reference, skin] of Object.entries(RETIRED_PASS_SKINS)) {
    assert.ok(references.has(reference), reference)
    const bar = reference.indexOf("|")
    assert.equal(retiredPassSkin(reference.slice(0, bar), reference.slice(bar + 1)), skin)
    assert.notEqual(skin.successor, reference.slice(0, bar))
  }
  assert.equal(retiredPassSkin("xeniel", "Đại chiến đỉnh cao"), undefined)
})
