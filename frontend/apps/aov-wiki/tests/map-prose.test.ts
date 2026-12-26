import assert from "node:assert/strict"
import { test } from "node:test"
import type { MapObject } from "@aov/ui/lib/battle-map"
import { isFolded, linesOf, pointsOf, runsOf } from "../src/features/modes/map/map-prose.ts"

const strong = (text: string) =>
  runsOf(text)
    .filter((run) => run.strong)
    .map((run) => run.text)

test("a text is read a line a point, without its dashes", () => {
  assert.deepEqual(pointsOf("- Một.\n\n- Hai."), [
    { label: null, text: "Một." },
    { label: null, text: "Hai." },
  ])
  assert.deepEqual(pointsOf(null), [])
})

test("the name before a colon stands apart, a sentence with a colon does not", () => {
  assert.deepEqual(pointsOf("Trụ đề kháng: Giảm 60% sát thương."), [
    { label: "Trụ đề kháng", text: "Giảm 60% sát thương." },
  ])
  const long = "Mọi thành viên phe hạ gục đều có thể nhặt và nhận: miễn tử"
  assert.deepEqual(pointsOf(long), [{ label: null, text: long }])
})

test("a long line is read as its sentences, and a decimal point ends none", () => {
  const [first, second] = [
    "Choáng trụ trong 2.5 giây rồi đi tiếp vào trong nhà chính của phe địch.",
    "Sau đó " + "a".repeat(70) + ".",
  ]
  assert.deepEqual(
    pointsOf(`${first} ${second}`).map(({ text }) => text),
    [first, second],
  )
})

test("a Chinese line has a wide colon and ends its sentences without a space", () => {
  const [first, second] = [
    "頭目生成後，先清掉附近的野怪與小兵，再集合全隊一起進攻。",
    "若敵方人數較多，不要勉強開打，先守住防禦塔，等下一次機會，再回來爭奪。",
  ]
  assert.deepEqual(pointsOf(`防禦塔攻擊：${first}${second}`), [
    { label: "防禦塔攻擊", text: first },
    { label: null, text: second },
  ])
  assert.deepEqual(strong("第 4 分鐘起，小兵移動速度提高 25%，持續 5 秒"), ["第 4 分鐘", "25%", "5 秒"])
})

test("Thai and Indonesian units stand out with their number", () => {
  assert.deepEqual(strong("ตั้งแต่นาทีที่ 4 นาน 90 วินาที"), ["นาทีที่ 4", "90 วินาที"])
  assert.deepEqual(strong("Mulai menit ke-4 selama 90 detik"), ["menit ke-4", "90 detik"])
})

test("the numbers of a text stand out with their unit", () => {
  assert.deepEqual(strong("Giảm 60% sát thương, kéo dài 5 giây, tối đa 2.5 giây."), ["60%", "5 giây", "2.5 giây"])
  assert.deepEqual(strong("Gây 40-96 sát thương, +150 giáp ở phút thứ 20, từ phút 4"), [
    "40-96",
    "+150",
    "phút thứ 20",
    "phút 4",
  ])
  assert.equal(
    runsOf("Phe hạ được 50 vàng.")
      .map((run) => run.text)
      .join(""),
    "Phe hạ được 50 vàng.",
  )
})

test("the first part is open, a long one after it waits folded and a short one does not", () => {
  const long = pointsOf("a".repeat(118))
  assert.equal(isFolded(long, 0), false)
  assert.equal(isFolded(long, 1), true)
  assert.equal(isFolded(pointsOf("Hạ giúp toàn đội nhận vàng."), 1), false)
})

const dragon = { code: "rong", name: "Rồng" } as MapObject
const tyrant = {
  code: "caesar-bao-chua",
  name: "Caesar bạo chúa",
  patrol: { seconds: 1200, path: [] },
} as unknown as MapObject

test("a line of a mark is of the object whose name it begins with", () => {
  const [first, second] = linesOf([dragon, tyrant], ["Rồng: Cho bùa 90 giây.", "Cổng tím: Nó chui vào đây."])
  assert.deepEqual(first, { object: dragon, patrol: false, name: "Rồng", said: "Cho bùa 90 giây." })
  assert.deepEqual(second, { object: null, patrol: false, name: "Cổng tím", said: "Nó chui vào đây." })
})

test("a line that names the walking boss is of the monster that walks the map", () => {
  const [line] = linesOf([dragon, tyrant], ["Boss đi tuần: Đi dọc sông."], ["Boss đi tuần", "Boss on patrol"])
  assert.equal(line?.object, tyrant)
  assert.equal(line?.patrol, true)
})

test("the game's own text of several lines stays one line of the mark", () => {
  const [line, ...others] = linesOf([dragon], ["Xuất hiện lần đầu: Phút thứ 2.\nHạ Rồng được nhận bùa."])
  assert.equal(others.length, 0)
  assert.equal(line?.said, "Phút thứ 2. Hạ Rồng được nhận bùa.")
})
