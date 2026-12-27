import assert from "node:assert/strict"
import test from "node:test"
import { itemChangeLine, itemChangeLines } from "../src/lib/item-change-lines.ts"

test("a note splits into one line per sentence, keeping decimals and the passive's own colon whole", () => {
  const lines = itemChangeLines(
    "Thêm 500 Năng lượng tối đa. Giảm hồi chiêu: 5% → 7.5%. Công thức: Phượng hoàng lệ + Dây chuyền hồng ngọc. " +
      "Thêm nội tại Phước lành mùa đông: lên cấp hồi 20% máu và 10% năng lượng trong 3 giây.",
  )
  assert.deepEqual(
    lines.map((line) => line.kind),
    ["gain", "stat", "recipe", "passive"],
  )
  assert.deepEqual(lines[1], {
    kind: "stat",
    label: "Giảm hồi chiêu",
    before: "5%",
    after: "7.5%",
    effect: "up",
    text: "Giảm hồi chiêu: 5% → 7.5%",
  })
  assert.deepEqual(lines[2], {
    kind: "recipe",
    parts: ["Phượng hoàng lệ", "Dây chuyền hồng ngọc"],
    text: "Công thức: Phượng hoàng lệ + Dây chuyền hồng ngọc",
  })
  assert.equal(lines[3].kind === "passive" && lines[3].name, "Phước lành mùa đông")
})

test("a higher price or a longer cooldown makes an entry weaker; a higher stat makes it stronger", () => {
  assert.equal(itemChangeLine("Giá: 740 → 800").kind === "stat" && itemChangeLine("Giá: 740 → 800").effect, "down")
  const price = itemChangeLine("Price: 450 → 300")
  assert.equal(price.kind === "stat" && price.effect, "up")
  const cooldown = itemChangeLine("Hồi chiêu: 60 giây → 45 giây")
  assert.equal(cooldown.kind === "stat" && cooldown.effect, "up")
  const speed = itemChangeLine("Cooldown Speed: 5% → 7.5%")
  assert.equal(speed.kind === "stat" && speed.effect, "up")
  const health = itemChangeLine("Máu tối đa: 800 → 600")
  assert.equal(health.kind === "stat" && health.effect, "down")
})

test("a gained or lost stat keeps its amount and label", () => {
  assert.deepEqual(itemChangeLine("Thêm 50 Công vật lý"), {
    kind: "gain",
    label: "Công vật lý",
    amount: "50",
    effect: "up",
    text: "Thêm 50 Công vật lý",
  })
  const loss = itemChangeLine("Bỏ 60 Hồi máu/5s")
  assert.equal(loss.kind, "loss")
  assert.equal(loss.kind === "loss" && loss.label, "Hồi máu/5s")
  assert.equal(loss.kind === "loss" && loss.effect, "down")
  assert.equal(itemChangeLine("Removes 10 Attack Damage").kind, "loss")
})

test("passives are read as added, removed or changed", () => {
  assert.deepEqual(itemChangeLine("Bỏ nội tại Cuồng bạo"), {
    kind: "passive",
    change: "removed",
    name: "Cuồng bạo",
    detail: null,
    text: "Bỏ nội tại Cuồng bạo",
  })
  const fresh = itemChangeLine("Nội tại mới: đánh thường cộng dồn tốc đánh")
  assert.equal(fresh.kind === "passive" && fresh.change, "added")
  const changed = itemChangeLine("Nội tại: Kháng hiệu ứng 35% → 30%")
  assert.equal(changed.kind === "passive" && changed.change, "changed")
  assert.equal(changed.kind === "passive" && changed.detail, "Kháng hiệu ứng 35% → 30%")
})

test("a sentence that names no number pair stays a plain note", () => {
  assert.deepEqual(itemChangeLine("Hồi chiêu nội tại còn 0.2 giây"), {
    kind: "note",
    text: "Hồi chiêu nội tại còn 0.2 giây",
  })
  assert.equal(itemChangeLine("Làm lại: thêm kích hoạt Hộ thân").kind, "note")
  assert.deepEqual(itemChangeLines("Bị gỡ khỏi cửa hàng."), [{ kind: "note", text: "Bị gỡ khỏi cửa hàng" }])
  assert.deepEqual(itemChangeLines(null), [])
})

test("the source line of an imported note is left out", () => {
  assert.deepEqual(itemChangeLines("Giáp: 225 → 240.\nNguồn: https://example.com/notes").length, 1)
})

/** What a line says, without the words it says it in. */
function sense(text: string) {
  return itemChangeLines(text).map((line) => {
    if (line.kind === "stat") return `${line.label} ${line.before}>${line.after} ${line.effect}`
    if (line.kind === "gain" || line.kind === "loss") return `${line.kind} ${line.amount} ${line.label}`
    if (line.kind === "recipe") return line.parts.join(" + ")
    if (line.kind === "passive") return `${line.change} ${line.name ?? line.detail}`
    return line.text
  })
}

test("the notes in Chinese read as figures, a recipe and passives like the Vietnamese ones", () => {
  assert.deepEqual(
    sense(
      "售價從740變為800。\n物理攻擊: 25 → 35\n新增7.5%跑速。\n移除240物理防禦。\n移除每5秒回血60點。\n合成：短劍 + 短刀\n" +
        "移除被動：激進。\n移除被動「噬魂」。\n新增被動：冬之祝福，升級時恢復20%生命。\n被動：韌性35% → 30%。\n被動冷卻時間縮短為0.2秒。",
    ),
    [
      "售價 740>800 down",
      "物理攻擊 25>35 up",
      "gain 7.5% 跑速",
      "loss 240 物理防禦",
      "loss 60 每5秒回血",
      "短劍 + 短刀",
      "removed 激進",
      "removed 噬魂",
      "added 冬之祝福，升級時恢復20%生命",
      "changed 韌性35% → 30%",
      "被動冷卻時間縮短為0.2秒",
    ],
  )
})

test("the notes in Thai read as figures, a recipe and passives like the Vietnamese ones", () => {
  assert.deepEqual(
    sense(
      "ราคาเปลี่ยนจาก 450 เป็น 300\nลดคูลดาวน์: 5% → 7.5%\nเพิ่ม HP สูงสุด 600\nเพิ่มค่าลดคูลดาวน์ 7.5%\nตัด HP/5 วิ 60 ออก\n" +
        "สูตรผสม: Short Sword + Dagger\nตัดติดตัว Speed Up ออก\nเพิ่มติดตัวใหม่: Winter Bless เมื่อเลเวลอัปฟื้นฟู HP 20%\n" +
        "ติดตัว: ค่าต้านทานสถานะ 35% → 30%\nคูลดาวน์ของติดตัวเหลือ 0.2 วินาที",
    ),
    [
      "ราคา 450>300 up",
      "ลดคูลดาวน์ 5%>7.5% up",
      "gain 600 HP สูงสุด",
      "gain 7.5% ลดคูลดาวน์",
      "loss 60 HP/5 วิ",
      "Short Sword + Dagger",
      "removed Speed Up",
      "added Winter Bless เมื่อเลเวลอัปฟื้นฟู HP 20%",
      "changed ค่าต้านทานสถานะ 35% → 30%",
      "คูลดาวน์ของติดตัวเหลือ 0.2 วินาที",
    ],
  )
})

test("the notes in Indonesian read as figures, a recipe and passives like the Vietnamese ones", () => {
  assert.deepEqual(
    sense(
      "Harga berubah dari 740 menjadi 800.\nCooldown Speed: 5% → 7.5%.\nMenambah 600 Max HP.\nMenghapus 60 HP/5s.\n" +
        "Resep: Short Sword + Dagger.\nMenghapus Passive Speed Up.\nPassive Soul Devourer dihapus.\n" +
        "Passive baru: Winter Bless, saat naik level memulihkan 20% HP.\nPassive: Resistance 35% → 30%.\n" +
        "Cooldown passive menjadi 0.2 detik.",
    ),
    [
      "Harga 740>800 down",
      "Cooldown Speed 5%>7.5% up",
      "gain 600 Max HP",
      "loss 60 HP/5s",
      "Short Sword + Dagger",
      "removed Speed Up",
      "removed Soul Devourer",
      "added Winter Bless, saat naik level memulihkan 20% HP",
      "changed Resistance 35% → 30%",
      "Cooldown passive menjadi 0.2 detik",
    ],
  )
})
