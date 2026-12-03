import assert from "node:assert/strict"
import { test } from "node:test"
import {
  momentDateText,
  momentForm,
  momentPayload,
  momentProblem,
  momentTitle,
  patchFirstDay,
  type HeroMoment,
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
    images: [{ assetId: "a1", label: "Batman cũ" }],
  })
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
