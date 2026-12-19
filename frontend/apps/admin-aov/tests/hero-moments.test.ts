import assert from "node:assert/strict"
import { test } from "node:test"
import {
  heroHistoryStops,
  marketPatchDay,
  momentDateText,
  momentForm,
  momentImageCaption,
  momentPayload,
  momentProblem,
  momentSkinOptions,
  momentTitle,
  patchFirstDay,
  type HeroMoment,
  type PublicHeroChange,
} from "../src/features/publishing/model/story/hero-moments"

const kaine: HeroMoment = {
  id: "m1",
  kind: "REPLACED",
  happenedOn: "2023-07-19",
  datePrecision: "DAY",
  patchVariantId: "p1",
  formerName: "Batman",
  sourceUrl: "https://liquipedia.net/honorofkings/Batman",
  texts: [
    { locale: "vi-VN", title: "Thay Batman", body: "" },
    { locale: "th-TH", title: "แทนที่ Batman", body: "" },
  ],
  images: [{ assetId: "a1", label: null }],
  sortOrder: 1,
  version: 3,
  updatedAt: "2026-12-03T00:00:00Z",
}

test("an edited moment keeps the languages the form does not show and sends its version", () => {
  const form = momentForm(kaine)
  form.texts["en-US"] = { title: " Replaced Batman ", body: "" }
  form.images[0].label = " Batman cũ "
  assert.deepEqual(momentPayload(form, kaine.version), {
    expectedVersion: 3,
    kind: "REPLACED",
    happenedOn: "2023-07-19",
    datePrecision: "DAY",
    patchVariantId: "p1",
    formerName: "Batman",
    sourceUrl: "https://liquipedia.net/honorofkings/Batman",
    texts: [
      { locale: "vi-VN", title: "Thay Batman", body: "" },
      { locale: "th-TH", title: "แทนที่ Batman", body: "" },
      { locale: "en-US", title: "Replaced Batman", body: "" },
    ],
    images: [{ assetId: "a1", label: "Batman cũ", skinKey: null }],
  })
})

test("a picture keeps the skin it names through an edit, and the skin's name leads its caption", () => {
  const form = momentForm({
    ...kaine,
    kind: "NEW_LOOK",
    images: [
      { assetId: "a1", label: "2017–2018", skinKey: "arthur-mac-dinh-1" },
      { assetId: "a2", label: null, skinKey: "arthur-bach-ma-1" },
    ],
  })
  form.images[1].skinKey = ""
  assert.deepEqual(momentPayload(form, 3).images, [
    { assetId: "a1", label: "2017–2018", skinKey: "arthur-mac-dinh-1" },
    { assetId: "a2", label: null, skinKey: null },
  ])

  const options = momentSkinOptions([
    { skinKey: "arthur-bach-ma-1", displayOrder: 2, translations: [{ locale: "vi-VN", name: "Bạch mã" }] },
    { skinKey: "arthur-mac-dinh-1", displayOrder: 1, translations: [{ locale: "vi-VN", name: "Arthur" }] },
    { skinKey: "arthur-ky-si-1", displayOrder: 3, translations: [{ locale: "en-US", name: "Knight" }] },
  ])
  assert.deepEqual(options, [
    { key: "arthur-mac-dinh-1", name: "Mặc định" },
    { key: "arthur-bach-ma-1", name: "Bạch mã" },
    { key: "arthur-ky-si-1", name: "Knight" },
  ])
  const names = new Map(options.map((option) => [option.key, option.name]))
  assert.equal(momentImageCaption({ label: "2017–2018", skinKey: "arthur-mac-dinh-1" }, names), "Mặc định · 2017–2018")
  assert.equal(momentImageCaption({ label: null, skinKey: "arthur-bach-ma-1" }, names), "Bạch mã")
  assert.equal(momentImageCaption({ label: "Ảnh cũ", skinKey: "gone" }, names), "Ảnh cũ")
  assert.equal(momentImageCaption({ label: " Icon cũ " }, names), "Icon cũ")
})

test("a new moment leaves out untitled languages, the version and a former name its kind has none of", () => {
  const form = momentForm()
  form.kind = "NEW_LOOK"
  form.happenedOn = "2019-05-01"
  form.formerName = "left over"
  form.texts = { "vi-VN": { title: "Ảnh mặc định mới", body: "Vẽ lại" }, "en-US": { title: " ", body: "" } }
  const body = momentPayload(form)
  assert.equal("expectedVersion" in body, false)
  assert.equal(body.formerName, null)
  assert.deepEqual(body.texts, [{ locale: "vi-VN", title: "Ảnh mặc định mới", body: "Vẽ lại" }])
})

test("the form says what is missing before it can be saved", () => {
  const form = momentForm()
  assert.match(momentProblem(form), /ngày/)
  form.happenedOn = "2023-11-14"
  form.kind = "REPLACED"
  assert.match(momentProblem(form), /tên cũ/)
  form.formerName = "The Joker"
  assert.match(momentProblem(form), /tiêu đề/)
  form.texts = { "vi-VN": { title: "Thay The Joker", body: "" }, "en-US": { title: "", body: "Text" } }
  assert.match(momentProblem(form), /en-US/)
  form.texts["en-US"].body = ""
  form.sourceUrl = "liquipedia.net"
  assert.match(momentProblem(form), /http/)
  form.sourceUrl = "https://liquipedia.net"
  assert.equal(momentProblem(form), "")
})

test("only an old look may be kept without its date, and then it sends neither date nor precision", () => {
  const form = momentForm()
  form.datePrecision = "UNKNOWN"
  form.texts = { "vi-VN": { title: "Ảnh trước khi vẽ lại", body: "" } }
  assert.match(momentProblem(form), /chưa rõ ngày/)
  form.kind = "NEW_LOOK"
  form.happenedOn = "2019-05-01"
  assert.equal(momentProblem(form), "")
  const body = momentPayload(form)
  assert.equal(body.happenedOn, null)
  assert.equal(body.datePrecision, null)
  const kept = momentForm({ ...kaine, kind: "NEW_LOOK", happenedOn: null, datePrecision: null })
  assert.equal(kept.datePrecision, "UNKNOWN")
  assert.equal(momentDateText({ happenedOn: null, datePrecision: null }), null)
})

test("dates read as precisely as they are known and titles fall back to Vietnamese", () => {
  assert.equal(momentDateText({ happenedOn: "2023-07-19", datePrecision: "DAY" }), "19/07/2023")
  assert.equal(momentDateText({ happenedOn: "2023-07-01", datePrecision: "MONTH" }), "07/2023")
  assert.equal(momentDateText({ happenedOn: "2023-01-01", datePrecision: "YEAR" }), "2023")
  assert.equal(momentTitle(kaine, "en-US"), "Thay Batman")
  assert.equal(momentTitle(kaine, "th-TH"), "แทนที่ Batman")
})

test("a patch brings the first day it came out, else the day it is named after", () => {
  const releases = [
    { variantId: "p1", status: "SCHEDULED", effectiveOn: "2023-07-20", effectiveAt: null },
    { variantId: "p1", status: "SCHEDULED", effectiveOn: null, effectiveAt: "2023-07-19T03:00:00Z" },
    { variantId: "p1", status: "CANCELLED", effectiveOn: "2023-07-01", effectiveAt: null },
  ]
  assert.equal(patchFirstDay(releases, { id: "p1", patchCode: "S3" }), "2023-07-19")
  assert.equal(patchFirstDay([], { id: "p2", patchCode: "2024-05-02" }), "2024-05-02")
  assert.equal(patchFirstDay([], { id: "p3", patchCode: "S4" }), "")
})

test("the timeline shows what the Wiki shows: recorded releases and reworks, replaced by moments that tell them", () => {
  const changes: PublicHeroChange[] = [
    { id: "release", patchVariantId: "p1", introducesHero: true, summary: "Ra mắt" },
    { id: "rework", patchVariantId: "p2", overallKind: "REWORK", summary: "Làm lại chiêu cuối" },
    { id: "buff", patchVariantId: "p3", overallKind: "BUFF", summary: "Tăng sát thương" },
    { id: "empty", patchVariantId: "p4", overallKind: "REWORK" },
  ]
  const days: Record<string, string> = { p1: "2023-07-19", p2: "2024-05-02", p3: "2024-06-01", p4: "2024-07-01" }
  const day = (change: PublicHeroChange) => days[change.patchVariantId] ?? null
  assert.deepEqual(
    heroHistoryStops([], changes, day).map((stop) => [stop.key, stop.kind, stop.date]),
    [
      ["release", "RELEASE", "2023-07-19"],
      ["rework", "REWORK", "2024-05-02"],
    ],
  )
  const look: HeroMoment = { ...kaine, id: "look", kind: "NEW_LOOK", happenedOn: "2024-05-01", patchVariantId: "p2" }
  assert.deepEqual(
    heroHistoryStops([look, kaine], changes, day).map((stop) => [stop.key, stop.kind]),
    [
      ["m1", "REPLACED"],
      ["look", "NEW_LOOK"],
    ],
  )
})

test("a recorded stop is dated by the patch's release in the market, else by the day the patch is named after", () => {
  const overview = {
    markets: [
      { id: "vn", code: "VN" },
      { id: "tw", code: "TW" },
    ],
    releases: [
      { variantId: "p1", regionId: "tw", status: "SCHEDULED", effectiveOn: "2023-07-12", effectiveAt: null },
      { variantId: "p1", regionId: "vn", status: "SCHEDULED", effectiveOn: "2023-07-19", effectiveAt: null },
    ],
    variants: [
      { id: "p1", patchCode: "S3" },
      { id: "p2", patchCode: "2024-05-02" },
    ],
  }
  const day = marketPatchDay(overview, "VN")
  assert.equal(day({ patchVariantId: "p1" }), "2023-07-19")
  assert.equal(day({ patchVariantId: "p2" }), "2024-05-02")
  assert.equal(day({ patchVariantId: "p9", patch: { id: "x", code: "2022-06-26" } }), "2022-06-26")
  assert.equal(marketPatchDay(undefined, "VN")({ patchVariantId: "p1" }), null)
})
