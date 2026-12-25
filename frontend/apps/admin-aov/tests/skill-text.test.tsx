import assert from "node:assert/strict"
import { test } from "node:test"
import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { SkillText } from "@aov/ui/components/skill-text"
import { markChangedWords } from "@aov/ui/lib/rich-text-diff"
import { skillRichLine, skillTextLines } from "@aov/ui/lib/skill-text"

// Source files compile with the classic JSX runtime in tests, as in the other rendering tests.
Object.assign(globalThis, { React })

const texts = (value: string, kind?: string) => skillTextLines(value, kind)?.map((line) => line.text)

test("a paragraph of the game becomes one idea a line, in its own words", () => {
  assert.deepEqual(texts("Bắn ra ba tia sét. Mỗi tia gây 0.5 lần sát thương.\nMục tiêu trúng nhiều tia chịu 30%."), [
    "Bắn ra ba tia sét.",
    "Mỗi tia gây 0.5 lần sát thương.",
    "Mục tiêu trúng nhiều tia chịu 30%.",
  ])
  // Text pasted without the space after a full stop is still two sentences.
  assert.deepEqual(texts("Giảm 75% với quái.Nếu đủ 5 điểm, nhận miễn khống"), [
    "Giảm 75% với quái.",
    "Nếu đủ 5 điểm, nhận miễn khống",
  ])
  assert.deepEqual(texts(""), [])
})

test("a sentence inside brackets stays with the sentence it explains", () => {
  assert.deepEqual(texts("Gây 200 sát thương (tối đa 3 lần. Không tính lính) lên địch. Kéo dài 2 giây."), [
    "Gây 200 sát thương (tối đa 3 lần. Không tính lính) lên địch.",
    "Kéo dài 2 giây.",
  ])
})

test("a colour or a highlight over two sentences covers both lines", () => {
  assert.deepEqual(texts("Mở đầu. <color=#D0B88E>Có dấu ấn thì hồi máu. Hạ gục thì làm mới.</color> Hết."), [
    "Mở đầu.",
    "<color=#D0B88E>Có dấu ấn thì hồi máu.</color>",
    "<color=#D0B88E>Hạ gục thì làm mới.</color>",
    "Hết.",
  ])
  const marked = markChangedWords("Gây 300. Làm choáng 1 giây.", "Gây 200. Đẩy lùi 1 giây.")!
  assert.deepEqual(
    texts(marked)?.map((line) => line.replace(/<\/?mark>/g, "")),
    ["Gây 300.", "Làm choáng 1 giây."],
  )
  assert.ok(texts(marked)!.every((line) => line.split("<mark>").length === line.split("</mark>").length))
})

test("words ahead of a colon name their line; a passive does not name itself again", () => {
  assert.deepEqual(skillTextLines("Tăng theo trạng thái.\n<color=#D0B88E>Bụi cỏ</color>: Hồi 2% máu.\n- Máu: 500"), [
    { lead: null, text: "Tăng theo trạng thái.", detail: false },
    { lead: "<color=#D0B88E>Bụi cỏ</color>", text: "Hồi 2% máu.", detail: true },
    { lead: "Máu", text: "500", detail: true },
  ])
  assert.deepEqual(skillTextLines("Nội tại: Hồi máu.", "PASSIVE"), [{ lead: null, text: "Hồi máu.", detail: false }])
  assert.equal(skillTextLines("Nội tại: Hồi máu.", "ACTIVE")![0]!.lead, "Nội tại")
  // A whole sentence before a colon is a sentence.
  assert.equal(skillTextLines("Khi đáp đất sẽ giúp bản thân nhận bùa lợi trong 3 giây: Tăng tốc")![0]!.lead, null)
})

test("conditions and notes follow what the ability does as details", () => {
  const details = (value: string) => skillTextLines(value)!.map((line) => line.detail)
  assert.deepEqual(details("Gọi sét. Sau 1 giây gây 200. Nếu hạ gục, giảm hồi chiêu. Sét có thể bị cản."), [
    false,
    false,
    true,
    true,
  ])
  // The first line is what the ability does, however it begins.
  assert.deepEqual(details("Khi đủ 2 điểm, đòn đánh được cường hóa. Khi trúng tướng, hồi máu."), [false, true])
  // The damage an ability is for never steps back behind the way to set it off.
  assert.deepEqual(details("Trúng đích thì tích dấu ấn. Khi đủ 5, gây 125 sát thương phép. Khi hết, hồi máu."), [
    false,
    false,
    true,
  ])
  // Named one beside another, the parts weigh the same.
  assert.deepEqual(details("Cận chiến: Chém tới trước.\nĐánh xa: Bắn tên."), [false, false])
  assert.deepEqual(details("Fires a bolt. If it hits a hero, it slows."), [false, true])
})

test("Chinese, Thai and Indonesian text is read the same way", () => {
  assert.deepEqual(
    skillTextLines("被動：命中後疊加1層印記（最多3層。對小兵無效）。若擊殺敵人，重置技能2。", "PASSIVE"),
    [
      { lead: null, text: "命中後疊加1層印記（最多3層。對小兵無效）。", detail: false },
      { lead: null, text: "若擊殺敵人，重置技能2。", detail: true },
    ],
  )
  assert.deepEqual(skillTextLines("召喚閃電。草叢：回復2%生命。"), [
    { lead: null, text: "召喚閃電。", detail: false },
    { lead: "草叢", text: "回復2%生命。", detail: true },
  ])
  assert.deepEqual(
    skillTextLines(
      "ติดตัว: ยิงสายฟ้า\nเมื่อครบ 5 ชั้น สร้างความเสียหายเวท 125\nหากกำจัดศัตรู จะฟื้นฟู HP",
      "PASSIVE",
    )!.map(({ detail }) => detail),
    [false, false, true],
  )
  assert.deepEqual(
    skillTextLines("Menembakkan petir. Jika membunuh musuh, memulihkan HP.")!.map(({ detail }) => detail),
    [false, true],
  )
  assert.equal(
    skillRichLine("造成200<color=#C6633E>（+50%物理攻擊）</color>點物理傷害，持續1.5秒（對小兵減半），並重置技能1。"),
    "造成<b>200</b><color=#C6633E>（+50%物理攻擊）</color>點物理傷害，持續<b>1.5秒</b><muted>（對小兵減半）</muted>，並重置技能1。",
  )
  assert.equal(
    skillRichLine("สโลว์ 30% นาน 2 วินาที แล้วรีเซ็ตสกิล 1"),
    "สโลว์ <b>30%</b> นาน <b>2 วินาที</b> แล้วรีเซ็ตสกิล 1",
  )
  assert.equal(
    skillRichLine("Slow 30% selama 2 detik, lalu reset skill 1"),
    "Slow <b>30%</b> selama <b>2 detik</b>, lalu reset skill 1",
  )
})

test("a word the game writes right against a percentage gets its space, except in Chinese and Thai", () => {
  assert.deepEqual(texts("Gây 375 (+86%Công phép) sát thương phép."), ["Gây 375 (+86% Công phép) sát thương phép."])
  assert.deepEqual(texts("Hồi <b>2%</b>máu tối đa, tăng 20%."), ["Hồi <b>2%</b> máu tối đa, tăng 20%."])
  assert.deepEqual(texts("造成200（+50%物理攻擊）點物理傷害。"), ["造成200（+50%物理攻擊）點物理傷害。"])
  assert.deepEqual(texts("เพิ่มความเร็ว 30%นาน 2 วินาที"), ["เพิ่มความเร็ว 30%นาน 2 วินาที"])
})

test("figures come forward and brackets step back, while the game's colours stay", () => {
  assert.equal(
    skillRichLine("Gây 200 <color=#C6633E>(+100%Công vật lý)</color> trong 1.5 giây (giảm nửa với lính)."),
    "Gây <b>200</b> <color=#C6633E>(+100% Công vật lý)</color> trong <b>1.5 giây</b> <muted>(giảm nửa với lính)</muted>.",
  )
  assert.equal(
    skillRichLine("Tăng 3/4/5 giây và 40%~68% tốc đánh"),
    "Tăng <b>3/4/5 giây</b> và <b>40%~68%</b> tốc đánh",
  )
  assert.equal(skillRichLine("Gây 5%Máu tối đa"), "Gây <b>5%</b> Máu tối đa")
  assert.equal(
    skillRichLine("Nhận <color=#5AADC9>15% miễn thương</color>"),
    "Nhận <color=#5AADC9><b>15%</b> miễn thương</color>",
  )
  // What only adds to the figure ahead of it belongs to that figure.
  assert.equal(
    skillRichLine("Hồi 90 (mỗi cấp +15) máu (+3% máu đã mất)"),
    "Hồi <b>90</b> <muted>(mỗi cấp +15)</muted> máu (+3% máu đã mất)",
  )
})

test("a number that names a thing is not a figure", () => {
  for (const line of ["Làm mới chiêu 1, chiêu 2", "Kích hoạt giai đoạn 2", "Đòn đánh thứ 4", "Resets Ability 1 and 2"])
    assert.equal(skillRichLine(line), line)
})

test("a text laid out in blocks reads as it was written", () => {
  assert.equal(skillTextLines("Gây 200. <note>Không tính lính. Không tính trụ.</note>"), null)
  const html = renderToStaticMarkup(<SkillText text="Gây 200. <note>Chú ý.</note>" rich={(value) => value} />)
  assert.match(html, /^<div class="aov-skill-text">/)
})

test("the lines are a list, its details marked", () => {
  const html = renderToStaticMarkup(
    <SkillText className="extra" text={"Lướt tới.\nBụi cỏ: Hồi 2% máu."} rich={(value) => value} />,
  )
  assert.equal(
    html,
    '<ul class="aov-skill-text extra"><li>Lướt tới.</li><li data-detail="true"><strong>Bụi cỏ:</strong> Hồi &lt;b&gt;2%&lt;/b&gt; máu.</li></ul>',
  )
})
