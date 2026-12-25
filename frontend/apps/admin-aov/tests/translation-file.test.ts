import assert from "node:assert/strict"
import { test } from "node:test"
import { fileOfMissing, readTranslationFile, textsOfFile } from "../src/features/translations/translation-file"
import type { CoverageEntry, TranslationArea } from "../src/features/translations/translation-model"
import { textKey, type TypedText } from "../src/features/translations/typed-texts"

const entry = (area: TranslationArea, partKey: string | null, fields: Record<string, string>): CoverageEntry => ({
  area,
  ownerId: "id-of-airi",
  ownerCode: "airi",
  partKey,
  name: Object.values(fields)[0]!,
  revisionId: "airi-1",
  fields: Object.entries(fields).map(([key, source]) => ({ key, source, written: ["vi-VN"], copied: [] })),
})
const skill = entry("HERO_SKILL", "dart", { name: "Phi tiêu", description: "Ném phi tiêu", effects: "Choáng" })
const skin = entry("HERO_SKIN", "white", { name: "Bạch Kiemono" })
const coverage = { locales: ["vi-VN"], entries: [skill, skin] }
const nothing = new Map<string, TypedText>()

test("the file of a language holds what it lacks and what is typed, without the words written elsewhere", () => {
  const typed: TypedText = { entry: skill, locale: "th-TH", field: "name", text: "ดาวกระจาย" }
  const file = fileOfMissing(coverage.entries, "th-TH", new Map([[textKey(skill, "th-TH", "name"), typed]]))

  assert.equal(file.locale, "th-TH")
  assert.deepEqual(
    file.entries.map(({ code, part, texts }) => [code, part, Object.keys(texts)]),
    [
      ["airi", "dart", ["name", "description"]],
      ["airi", "white", ["name"]],
    ],
  )
  assert.equal(file.entries[0]!.texts.name!.text, "ดาวกระจาย")
  assert.equal(file.entries[0]!.texts.description!.text, "")
})

test("a file that went out and came back filled in lands in the same boxes", () => {
  const file = fileOfMissing(coverage.entries, "th-TH")
  file.entries[1]!.texts.name!.text = "กิโมโนขาว"
  file.entries[1]!.texts.name!.translatedFrom = "White Kimono"

  const { texts, changed, written, unknown } = textsOfFile(readTranslationFile(JSON.stringify(file)), coverage, nothing)

  assert.deepEqual(texts, [
    { entry: skin, locale: "th-TH", field: "name", text: "กิโมโนขาว", translatedFrom: "White Kimono" },
  ])
  assert.deepEqual([changed, written, unknown], [0, 0, 0])
})

test("a translation of another text, one already there and one of nothing on the site stay out", () => {
  const text = (code: string, part: string, source: string) => ({
    area: "HERO_SKIN" as const,
    code,
    part,
    texts: { name: { source, text: "X" } },
  })
  const file = { locale: "th-TH", entries: [text("airi", "white", "Kimono trắng"), text("butterfly", "white", "")] }
  const left = textsOfFile(readTranslationFile(JSON.stringify(file)), coverage, nothing)
  assert.deepEqual([left.texts.length, left.changed, left.unknown], [0, 1, 1])

  const own: TypedText = { entry: skin, locale: "th-TH", field: "name", text: "ชุดขาว" }
  const again = { locale: "th-TH", entries: [text("airi", "white", "Bạch Kiemono")] }
  const typed = new Map([[textKey(skin, "th-TH", "name"), own]])
  assert.equal(textsOfFile(readTranslationFile(JSON.stringify(again)), coverage, typed).written, 1)
})

test("any other file is refused", () => {
  assert.throws(() => readTranslationFile("name;text"), /không phải JSON/)
  assert.throws(() => readTranslationFile('{"locale":"th-TH"}'), /không phải tệp bản dịch/)
})
