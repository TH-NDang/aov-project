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
