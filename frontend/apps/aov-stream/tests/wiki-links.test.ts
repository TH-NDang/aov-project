import assert from "node:assert/strict"
import { test } from "node:test"
import { wikiSlugLookup } from "@aov/ui/lib/wiki-routes"
import { describeEntry, wikiEntryUrl } from "../src/lib/wiki-links.ts"

test("an entry opens on the Wiki by its code, by its id without one, in the reader's language", () => {
  const wiki = "https://athahub.com/wiki"
  assert.equal(
    wikiEntryUrl(wiki, "heroes", { id: "h1", code: "airi" }, "vi-VN"),
    "https://athahub.com/wiki/vi/tuong/airi",
  )
  assert.equal(
    wikiEntryUrl(`${wiki}/`, "items", { id: "i1", code: "giay-kien-cuong" }, "en"),
    "https://athahub.com/wiki/en/armory/items/giay-kien-cuong",
  )
  assert.equal(
    wikiEntryUrl(wiki, "enchantments", { id: "e 1", code: "" }, "vi-VN"),
    "https://athahub.com/wiki/vi/kho/phu-hieu/e%201",
  )
})

test("with the Wiki's slug index an entry opens at its slug in the reader's language", () => {
  const lookup = wikiSlugLookup([
    { kind: "spell", id: "s1", code: "toc-bien", slugs: { "vi-VN": "toc-bien", "en-US": "sprint" } },
  ])
  assert.equal(
    wikiEntryUrl("https://athahub.com", "spells", { id: "s1", code: "toc-bien" }, "en-US", lookup),
    "https://athahub.com/en/armory/spells/sprint",
  )
})

test("a card keeps an item's stats and the whole of what it does, with the heading of each line apart", () => {
  assert.deepEqual(
    describeEntry(
      "+10% Giảm hồi chiêu\n+200 Giáp\n+800 Máu tối đa\n+5 Hồi máu\n+1 Khác\n\nNội tại duy nhất – Sức mạnh: gây thêm\nDòng sau\n\nHồi chiêu: 60 giây.",
    ),
    {
      stats: [
        { amount: "+10%", name: "Giảm hồi chiêu" },
        { amount: "+200", name: "Giáp" },
        { amount: "+800", name: "Máu tối đa" },
        { amount: "+5", name: "Hồi máu" },
        { amount: "+1", name: "Khác" },
      ],
      cooldown: "60 giây",
      text: [
        [
          { label: "Nội tại duy nhất – Sức mạnh", body: "gây thêm" },
          { label: null, body: "Dòng sau" },
        ],
      ],
    },
  )
  assert.deepEqual(describeEntry("Chuyển 16% máu đã mất thành sát thương. Hồi chiêu: 60 giây."), {
    stats: [],
    cooldown: null,
    text: [[{ label: null, body: "Chuyển 16% máu đã mất thành sát thương. Hồi chiêu: 60 giây." }]],
  })
  assert.deepEqual(describeEntry("<b>+1.6</b> Công phép"), {
    stats: [{ amount: "+1.6", name: "Công phép" }],
    cooldown: null,
    text: [],
  })
  assert.deepEqual(describeEntry(""), { stats: [], cooldown: null, text: [] })
  assert.deepEqual(describeEntry(null), { stats: [], cooldown: null, text: [] })
})

test("the wait between uses stands apart once, wherever its line is, and a stat keeps a sign spaced from its number", () => {
  assert.deepEqual(describeEntry("Lướt tới nơi chỉ định.\nCooldown: 120 s\n\nHồi chiêu: 90 giây."), {
    stats: [],
    cooldown: "120 s",
    text: [[{ label: null, body: "Lướt tới nơi chỉ định." }], [{ label: "Hồi chiêu", body: "90 giây." }]],
  })
  assert.deepEqual(describeEntry("+ 5 Tốc chạy\n−2,5% Giáp").stats, [
    { amount: "+5", name: "Tốc chạy" },
    { amount: "−2,5%", name: "Giáp" },
  ])
})
