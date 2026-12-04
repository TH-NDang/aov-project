import assert from "node:assert/strict"
import { test } from "node:test"
import type {
  Catalog,
  GameContent,
  Participant,
  PictureFind,
  PictureReading,
  Reference,
} from "@aov/community-contracts"
import { itemIndex } from "../src/features/esports/model/build"
import {
  pictureSeats,
  placeArcana,
  seatDrop,
  type Dropped,
  type SeatDrop,
} from "../src/features/esports/model/picture-drops"
import {
  foundWords,
  pictureThings,
  regionBetween,
  rowsOf,
  trayLines,
  wholeRegion,
  type PicturePeople,
  type PictureThing,
} from "../src/features/esports/model/picture-reading"

const reference = (id: string, name: string, extra: Partial<Reference> = {}): Reference => ({
  id,
  code: id,
  name,
  ...extra,
})
const catalog: Catalog = {
  heroes: [reference("valhein", "Valhein"), reference("tulen", "Tulen")],
  items: [
    reference("boots", "Giày", { tier: 1 }),
    reference("loki", "Gươm Loki", { tier: 3 }),
    reference("saint", "Thánh kiếm", { tier: 3 }),
  ],
  spells: [reference("flash", "Tốc biến"), reference("punish", "Trừng trị"), reference("punish-2", "Trừng trị+")],
  enchantments: [
    reference("light-1", "Sung mãn", { branchCode: "thap-quang-minh", tier: 1 }),
    reference("light-2", "Hộ vệ", { branchCode: "thap-quang-minh", tier: 2 }),
    reference("light-3", "Thần quang", { branchCode: "thap-quang-minh", tier: 3 }),
    reference("abyss-1", "Khát máu", { branchCode: "vuc-hon-mang", tier: 1 }),
    reference("abyss-3", "Đấu khí", { branchCode: "vuc-hon-mang", tier: 3 }),
    reference("forest-2", "Mắt rừng", { branchCode: "rung-nguyen-sinh", tier: 2 }),
  ],
  arcana: [
    reference("red-ad", "Đỏ III Công vật lý", { color: "RED", tier: 3 }),
    reference("red-crit", "Đỏ III Chí mạng", { color: "RED", tier: 3 }),
  ],
}
const find = (kind: PictureFind["kind"], id: string, x: number, y: number, extra: Partial<PictureFind> = {}) => ({
  kind,
  id,
  box: { x, y, width: 20, height: 20 },
  score: 0.9,
  sure: true,
  alternatives: [],
  source: "ICON" as const,
  ...extra,
})
const reading = (found: PictureFind[], width = 500, height = 300): PictureReading => ({
  width,
  height,
  found,
  missingIcons: 0,
})

test("things are named by the game's catalogue and placed in the whole picture", () => {
  const region = { x: 100, y: 40, width: 1000, height: 600 }
  const things = pictureThings(
    reading([
      find("HERO", "valhein", 10, 20),
      find("SPELL", "punish", 50, 20, { sure: false, alternatives: [{ kind: "SPELL", id: "punish-2" }] }),
      find("ITEM", "gone", 80, 20),
      find("ARCANA", "red-ad", 0, 100, { source: "TEXT", text: "Công vật lý x10", count: 10 }),
    ]),
    catalog,
    region,
  )
  assert.deepEqual(
    things.map((thing) => [thing.kind, thing.reference.name, thing.box, thing.count]),
    [
      ["HERO", "Valhein", { x: 120, y: 80, width: 40, height: 40 }, null],
      ["SPELL", "Trừng trị", { x: 200, y: 80, width: 40, height: 40 }, null],
      ["ARCANA", "Đỏ III Công vật lý", { x: 100, y: 240, width: 40, height: 40 }, 10],
    ],
    "the reading was of a region sent at half its size; a thing the catalogue lacks is left out",
  )
  assert.deepEqual(
    things[1]!.alternatives.map((other) => other.name),
    ["Trừng trị+"],
  )
  assert.equal(new Set(things.map((thing) => thing.key)).size, things.length)
})

const people: PicturePeople = {
  teams: [
    { id: "sgp", name: "Saigon Phantom", shortName: "SGP", logoUrl: "https://img/sgp.png" },
    { id: "bru", name: "Buriram United", shortName: "BRU" },
  ],
  players: [
    { id: "fish", name: "Fish", teamId: "sgp" },
    { id: "nolan", name: "Nolan", teamId: "sgp" },
    { id: "nunu", name: "Nunu", teamId: "bru" },
  ],
}

test("teams and players are named by the match, each kept in one place of the picture", () => {
  const things = pictureThings(
    reading([
      find("TEAM", "sgp", 10, 10, { sure: false, score: 0.82 }),
      find("TEAM", "sgp", 200, 10, { source: "TEXT", text: "SAIGON PHANTOM", score: 0.97 }),
      find("PLAYER", "fish", 10, 100, { source: "TEXT", text: "FISH", score: 1 }),
      find("PLAYER", "fish", 300, 100, { source: "TEXT", text: "FISH", score: 0.9, lane: "MID" }),
      find("PLAYER", "someone", 10, 200, { source: "TEXT", text: "SOMEONE" }),
      find("HERO", "tulen", 10, 250, { grey: true }),
    ]),
    catalog,
    wholeRegion(500, 300),
    people,
  )
  assert.deepEqual(
    things.map((thing) => [thing.kind, thing.reference.name, thing.box.x, thing.lane, thing.teamId, thing.grey]),
    [
      ["TEAM", "SGP", 200, null, "sgp", false],
      ["PLAYER", "Fish", 300, "MID", "sgp", false],
      ["HERO", "Tulen", 10, null, null, true],
    ],
    "the place that tells the lane wins; a player of neither team is left out",
  )
  assert.equal(things[0]!.team?.logoUrl, "https://img/sgp.png")
  assert.equal(foundWords(things), "1 tướng, 1 tuyển thủ, 1 đội")
})

test("players read with their lanes sit in the lane of their team's side", () => {
  const side = (name: "BLUE" | "RED", teamId: string) => ({
    side: name,
    teamId,
    bans: [],
    participants: (["TOP", "JUNGLE", "MID", "DRAGON", "SUPPORT"] as const).map((lane) => ({
      lane,
      hero: { id: "", name: "" },
      arcana: { status: "UNKNOWN" as const, entries: [] },
      enchantments: { status: "UNKNOWN" as const, entries: [] },
      equipmentSnapshots: [],
    })),
  })
  const content = { sides: [side("BLUE", "bru"), side("RED", "sgp")] } as unknown as GameContent
  const seen = (id: string, lane: PictureThing["lane"], teamId: string | null) => ({
    reference: reference(id, id),
    lane,
    teamId,
  })
  const seats = pictureSeats(content, [
    seen("fish", "MID", "sgp"),
    seen("nolan", "MID", "sgp"),
    seen("nunu", "DRAGON", "bru"),
    seen("lost", null, "sgp"),
    seen("guest", "TOP", "other"),
  ])
  assert.deepEqual(Object.fromEntries(seats), { "RED:MID": "fish", "BLUE:DRAGON": "nunu" })
})

test("things are read in the rows of the picture, left to right", () => {
  const thing = (name: string, x: number, y: number): PictureThing => ({
    key: name,
    kind: "ITEM",
    reference: reference(name, name),
    box: { x, y, width: 20, height: 20 },
    sure: true,
    count: null,
    alternatives: [],
    grey: false,
    lane: null,
    teamId: null,
  })
  const rows = rowsOf([thing("b2", 60, 104), thing("a2", 30, 3), thing("b1", 10, 98), thing("a1", 5, 0)])
  assert.deepEqual(
    rows.map((row) => row.map((entry) => entry.key)),
    [
      ["a1", "a2"],
      ["b1", "b2"],
    ],
  )
})

test("rows of one thing in a column are laid out as one line", () => {
  const thing = (name: string, x: number, y: number): PictureThing => ({
    key: name,
    kind: "SPELL",
    reference: reference(name, name),
    box: { x, y, width: 20, height: 20 },
    sure: true,
    count: null,
    alternatives: [],
    grey: false,
    lane: null,
    teamId: null,
  })
  const lines = trayLines([
    thing("s1", 0, 0),
    thing("s2", 0, 40),
    thing("p1", 0, 80),
    thing("p2", 40, 80),
    thing("s3", 0, 120),
    thing("s4", 0, 160),
  ])
  assert.deepEqual(
    lines.map((line) => line.map((entry) => entry.key)),
    [
      ["s1", "s2"],
      ["p1", "p2"],
      ["s3", "s4"],
    ],
  )
})

test("a drag over the picture is a region inside it; a short one is the whole picture", () => {
  assert.deepEqual(regionBetween({ x: 300, y: 200 }, { x: -20, y: 40 }, 400, 300), {
    x: 0,
    y: 40,
    width: 300,
    height: 160,
  })
  assert.deepEqual(regionBetween({ x: 10, y: 10 }, { x: 20, y: 200 }, 400, 300), wholeRegion(400, 300))
})

test("the count of what was found is said by kind", () => {
  const things = pictureThings(
    reading([find("HERO", "valhein", 0, 0), find("HERO", "tulen", 30, 0), find("ITEM", "loki", 0, 40)]),
    catalog,
    wholeRegion(500, 300),
  )
  assert.equal(foundWords(things), "2 tướng, 1 trang bị")
  assert.equal(foundWords([]), "Không thấy gì của danh mục ván này")
})

const player = (change: Partial<Participant> = {}): Participant => ({
  lane: "TOP",
  hero: { id: "valhein", name: "Valhein" },
  spell: null,
  arcana: { status: "UNKNOWN", entries: [] },
  enchantments: { status: "UNKNOWN", entries: [] },
  equipmentSnapshots: [],
  equipmentEvents: [],
  ...change,
})
const dropped = (
  kind: "HERO" | "ITEM" | "SPELL" | "ENCHANTMENT" | "ARCANA",
  id: string,
  count: number | null = null,
): Dropped => {
  const lists = {
    HERO: "heroes",
    ITEM: "items",
    SPELL: "spells",
    ENCHANTMENT: "enchantments",
    ARCANA: "arcana",
  } as const
  return { kind, reference: catalog[lists[kind]].find((entry) => entry.id === id)!, count }
}
const items = itemIndex(catalog.items)
const drop = (participant: Participant, thing: Dropped) => seatDrop(participant, thing, "Top", items, 900)
const applied = (participant: Participant, plan: SeatDrop) => {
  assert.ok("change" in plan, "refusal" in plan ? plan.refusal : "")
  return plan.change(participant)
}

test("a spell is recorded, and one in its place is replaced after asking", () => {
  const empty = player()
  const plan = drop(empty, dropped("SPELL", "flash"))
  assert.equal("change" in plan && plan.ask, null)
  assert.deepEqual(applied(empty, plan).spell, { id: "flash", name: "Tốc biến" })
  assert.equal("change" in plan && plan.text, "Đã ghi phụ trợ của Top: Tốc biến")

  const flash = player({ spell: { id: "flash", name: "Tốc biến" }, spellObservedAtSeconds: 30 })
  const swap = drop(flash, dropped("SPELL", "punish"))
  assert.equal("change" in swap && swap.ask?.title, "Thay phụ trợ của Top?")
  assert.deepEqual(applied(flash, swap), {
    ...flash,
    spell: { id: "punish", name: "Trừng trị" },
    spellObservedAtSeconds: null,
  })
  assert.deepEqual(drop(flash, dropped("SPELL", "flash")), { refusal: "Top đã có phụ trợ Tốc biến." })
})

test("an emblem goes where the game puts it", () => {
  const empty = player()
  assert.deepEqual(drop(empty, dropped("ENCHANTMENT", "abyss-1")), {
    refusal: "Chưa biết nhánh chính của Top. Thả phù hiệu cấp III trước.",
  })
  const main = applied(empty, drop(empty, dropped("ENCHANTMENT", "light-3")))
  assert.deepEqual(
    main.enchantments.entries.map((entry) => [entry.selection.name, entry.primary]),
    [["Thần quang", true]],
  )
  assert.equal(main.enchantments.status, "PARTIAL")
  const both = applied(main, drop(main, dropped("ENCHANTMENT", "light-1")))
  const side = applied(both, drop(both, dropped("ENCHANTMENT", "abyss-1")))
  assert.deepEqual(
    side.enchantments.entries.map((entry) => [entry.selection.name, entry.primary]),
    [
      ["Sung mãn", true],
      ["Thần quang", true],
      ["Khát máu", false],
    ],
  )
  assert.deepEqual(drop(side, dropped("ENCHANTMENT", "forest-2")), {
    refusal: "Phù hiệu phụ cấp II cần cấp I cùng nhánh ở ô Phụ I trước.",
  })
  const turned = drop(side, dropped("ENCHANTMENT", "abyss-3"))
  assert.ok("change" in turned)
  assert.equal(turned.ask?.title, "Đổi nhánh chính của Top sang Vực Hỗn Mang?")
  assert.equal(turned.ask?.description, "2 phù hiệu đã ghi sẽ bị bỏ: Sung mãn, Khát máu.")
})

test("a stone takes the count the picture read, as far as its colour has room", () => {
  const stone = catalog.arcana[0]!
  const crit = catalog.arcana[1]!
  assert.deepEqual(placeArcana([], stone, 6), [
    { selection: { id: "red-ad", name: stone.name }, color: "RED", count: 6 },
  ])
  const six = placeArcana([], stone, 6)
  assert.deepEqual(
    placeArcana(six, crit, 10).map((entry) => entry.count),
    [6, 4],
  )
  assert.deepEqual(placeArcana([], stone, null)[0]!.count, 10, "without a count it fills the colour")

  const full = player({ arcana: { status: "PARTIAL", entries: placeArcana([], stone, 10) } })
  const swap = drop(full, dropped("ARCANA", "red-crit", 10))
  assert.ok("change" in swap)
  assert.equal(swap.ask?.title, "Thay ngọc của Top?")
  assert.deepEqual(
    applied(full, swap).arcana.entries.map((entry) => [entry.selection.id, entry.count]),
    [["red-crit", 10]],
  )
  const split = player({ arcana: { status: "PARTIAL", entries: placeArcana(placeArcana([], stone, 6), crit, 4) } })
  const kept = drop(split, dropped("ARCANA", "red-ad", 10))
  assert.ok("refusal" in kept && kept.refusal.startsWith("Top đã có"), "the colour has no more room for it")
  const other = { selection: { id: "red-other", name: "Đỏ III Khác" }, color: "RED" as const, count: 6 }
  const shared = player({ arcana: { status: "PARTIAL", entries: [{ ...split.arcana.entries[1]!, count: 4 }, other] } })
  assert.deepEqual(drop(shared, dropped("ARCANA", "red-ad", 5)), {
    refusal: "Màu này của Top đã đủ 10 viên. Bớt một ngọc trong Ngọc trước.",
  })
})

test("an item is added to what the player built; one the build does not take is refused", () => {
  const empty = player()
  const plan = drop(empty, dropped("ITEM", "loki"))
  assert.equal("change" in plan && plan.text, "Đã thêm Gươm Loki của Top")
  const built = applied(empty, plan)
  assert.deepEqual(
    built.build?.map((step) => [step.item.name, step.role]),
    [["Gươm Loki", "CORE"]],
  )
  assert.deepEqual(drop(built, dropped("ITEM", "loki")), { refusal: "Mỗi món chỉ ghi một lần. (Gươm Loki)" })
  assert.deepEqual(drop(empty, dropped("ITEM", "boots")), { refusal: "Chỉ ghi trang bị cấp 2 và cấp 3. (Giày)" })
  const protective = seatDrop(empty, dropped("ITEM", "saint"), "Top", items, 900, { saint: "PROTECTIVE" })
  assert.deepEqual(applied(empty, protective).build?.[0]?.role, "PROTECTIVE")
})
