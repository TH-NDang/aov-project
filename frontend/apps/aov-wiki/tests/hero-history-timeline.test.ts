import assert from "node:assert/strict"
import test from "node:test"
import type { WikiPatch } from "../src/context/wiki-context.tsx"
import type { HeroHistoryEntry } from "../src/lib/hero-api.ts"
import type { PatchChangeRow } from "../src/lib/updates-api.ts"
import {
  heroTimeline,
  historyImageCaption,
  historyPictureLabel,
  momentHeading,
  momentImageShape,
} from "../src/features/hero/model/hero-history-timeline.ts"

const patch = (id: string, regionalDate: string | null, code = id) =>
  ({ id, code, regionalDate, published: true }) as unknown as WikiPatch

const entry = (fields: Partial<HeroHistoryEntry>): HeroHistoryEntry => ({
  id: "entry",
  kind: "MOMENT",
  happenedOn: "2024-01-01",
  datePrecision: "DAY",
  locale: "vi-VN",
  title: "Moment",
  body: "",
  images: [],
  ...fields,
})

test("releases and reworks come from the recorded changes, oldest first", () => {
  const rows: PatchChangeRow[] = [
    { id: "rework", patchVariantId: "p2", overallKind: "REWORK", summary: "Làm lại chiêu cuối" },
    { id: "buff", patchVariantId: "p3", overallKind: "BUFF", summary: "Tăng sát thương" },
    { id: "release", patchVariantId: "p1", introducesHero: true, summary: "Ra mắt" },
  ]
  const moments = heroTimeline(
    rows,
    [],
    [patch("p1", "2023-07-19T00:00:00Z"), patch("p2", "2024-05-02"), patch("p3", null)],
  )
  assert.deepEqual(
    moments.map((moment) => [moment.key, moment.kind, moment.date]),
    [
      ["release", "RELEASE", "2023-07-19"],
      ["rework", "REWORK", "2024-05-02"],
    ],
  )
})

test("an editor's moment on the same patch takes the recorded one's place", () => {
  const rows: PatchChangeRow[] = [
    { id: "release", patchVariantId: "p1", introducesHero: true, summary: "Ra mắt" },
    { id: "rework", patchVariantId: "p2", overallKind: "REWORK", summary: "Làm lại" },
  ]
  const moments = heroTimeline(
    rows,
    [
      entry({ id: "replaced", kind: "REPLACED", happenedOn: "2023-07-19", formerName: "Batman", title: "Thay Batman" }),
      entry({ id: "look", kind: "NEW_LOOK", happenedOn: "2024-05-01", datePrecision: "MONTH", patchVariantId: "p2" }),
    ],
    [patch("p1", "2023-07-19"), patch("p2", "2024-05-02")],
  )
  assert.deepEqual(
    moments.map((moment) => [moment.key, moment.kind]),
    [
      ["replaced", "REPLACED"],
      ["look", "NEW_LOOK"],
    ],
  )
  assert.equal(moments[1].patch?.id, "p2")
})

test("a patch named after its day stands in for a missing date, and a moment with no day goes last", () => {
  const rows: PatchChangeRow[] = [
    { id: "late", patchVariantId: "p9", overallKind: "REWORK", summary: "?" },
    {
      id: "named",
      patchVariantId: "p8",
      overallKind: "REWORK",
      summary: "Làm lại",
      patch: { id: "x", code: "2022-06-26", title: "" },
    },
  ]
  const moments = heroTimeline(rows, [], [patch("p9", null, "S1"), patch("p8", null, "S2")])
  assert.deepEqual(
    moments.map((moment) => [moment.key, moment.date]),
    [
      ["named", "2022-06-26"],
      ["late", null],
    ],
  )
})

test("an old look kept without its date goes after the dated stops, with no date of its own", () => {
  const rows: PatchChangeRow[] = [{ id: "release", patchVariantId: "p1", introducesHero: true, summary: "Ra mắt" }]
  const moments = heroTimeline(
    rows,
    [
      entry({ id: "old-art", kind: "NEW_LOOK", happenedOn: undefined, datePrecision: undefined }),
      entry({ id: "redraw", kind: "NEW_LOOK", happenedOn: "2022-01-01", datePrecision: "YEAR" }),
    ],
    [patch("p1", "2017-06-01")],
  )
  assert.deepEqual(
    moments.map((moment) => [moment.key, moment.date, moment.precision]),
    [
      ["release", "2017-06-01", "DAY"],
      ["redraw", "2022-01-01", "YEAR"],
      ["old-art", null, null],
    ],
  )
})

test("the market's recorded release dates the release told by the patch changes", () => {
  const rows: PatchChangeRow[] = [{ id: "release", patchVariantId: "p1", introducesHero: true, summary: "Ra mắt" }]
  const moments = heroTimeline(rows, [], [patch("p1", "2023-06-20")], {
    releasedOn: "2023-07-19",
    datePrecision: "DAY",
    sourceUrl: "https://lienquan.garena.vn/kaine",
  })
  assert.deepEqual(
    moments.map((moment) => [moment.key, moment.date, moment.patchVariantId, moment.sourceUrl]),
    [["release", "2023-07-19", "p1", "https://lienquan.garena.vn/kaine"]],
  )
})

test("a hero out years before the patch that renamed it keeps that patch for the rename", () => {
  const rows: PatchChangeRow[] = [
    { id: "release", patchVariantId: "p1", introducesHero: true, summary: "Thay cho Batman" },
  ]
  const renamed = entry({
    id: "renamed",
    kind: "RENAMED",
    happenedOn: "2023-07-19",
    patchVariantId: "p1",
    formerName: "Batman",
  })
  const moments = heroTimeline(rows, [renamed], [patch("p1", "2023-07-19")], {
    releasedOn: "2017-06-01",
    datePrecision: "MONTH",
    sourceUrl: "https://www.youtube.com/watch?v=trailer",
  })
  assert.deepEqual(
    moments.map((moment) => [moment.kind, moment.date, moment.patchVariantId ?? null, moment.body ?? null]),
    [
      ["RELEASE", "2017-06-01", null, null],
      ["RENAMED", "2023-07-19", "p1", null],
    ],
  )
})

test("a recorded release with no patch change makes a release stop of its own", () => {
  const moments = heroTimeline([], [entry({ id: "look", kind: "NEW_LOOK", happenedOn: "2020-03-01" })], [], {
    releasedOn: "2016-11-01",
    datePrecision: "MONTH",
  })
  assert.deepEqual(
    moments.map((moment) => [moment.kind, moment.date, moment.precision]),
    [
      ["RELEASE", "2016-11-01", "MONTH"],
      ["NEW_LOOK", "2020-03-01", "DAY"],
    ],
  )
})

test("an editor's written release still stands in for the recorded one", () => {
  const moments = heroTimeline(
    [],
    [entry({ id: "renamed", kind: "REPLACED", happenedOn: "2023-07-19", formerName: "Batman" })],
    [],
    { releasedOn: "2023-07-19", datePrecision: "DAY" },
  )
  assert.deepEqual(
    moments.map((moment) => moment.kind),
    ["REPLACED"],
  )
})

test("wide art keeps its shape, icons stay square", () => {
  const media = (width: number, height: number) =>
    ({ assetId: "a", currentVersion: { url: "", width, height } }) as unknown as Parameters<typeof momentImageShape>[0]
  assert.equal(momentImageShape(media(1920, 1080)), "wide")
  assert.equal(momentImageShape(media(128, 128)), "square")
  assert.equal(momentImageShape(media(600, 900)), "tall")
})

test("an old picture that names a skin takes the skin's name in the reader's language", () => {
  const names = new Map([["lauriel-doa-lac-thien-su-1", "Blackwing"]])
  const caption = (image: { label?: string | null; skinKey?: string | null }) =>
    historyImageCaption(image, "lauriel", names, "Default")

  assert.equal(caption({ skinKey: "lauriel-doa-lac-thien-su-1" }), "Blackwing")
  // The hero's own appearance is not in the skin catalog; its years stay beside the name.
  assert.equal(caption({ skinKey: "lauriel-mac-dinh-1", label: "2017–2018" }), "Default · 2017–2018")
  assert.equal(caption({ skinKey: "default" }), "Default")
  // A skin the catalog does not show, or another hero's default, leaves the label as it is.
  assert.equal(caption({ skinKey: "lauriel-an-1", label: "Old art" }), "Old art")
  assert.equal(caption({ skinKey: "arthur-mac-dinh-1" }), null)
  // A picture that names no skin keeps its label.
  assert.equal(caption({ label: " Old icon " }), "Old icon")
  assert.equal(caption({}), null)
})

test("an old art moment titled with its kind's name shows that name once, beside its date", () => {
  assert.equal(momentHeading("Ảnh cũ", "NEW_LOOK"), null)
  assert.equal(momentHeading(" old art ", "NEW_LOOK"), null)
  assert.equal(momentHeading("Ảnh cũ trước khi đổi tên", "NEW_LOOK"), "Ảnh cũ trước khi đổi tên")
  assert.equal(momentHeading("Ảnh cũ", "MOMENT"), "Ảnh cũ")
  assert.equal(momentHeading("  ", "MOMENT"), null)
})

test("a picture's label, stored in Vietnamese, is said in the reader's language", () => {
  const english = (label: string) => historyPictureLabel(label, (_, words) => words)
  assert.equal(english("Nội tại"), "Passive")
  assert.equal(english("Chiêu 2"), "Ability 2")
  assert.equal(english("Chiêu cuối"), "Ultimate")
  assert.equal(english("Hình nền mặc định cũ"), "Old default art")
  // Names and years are the same everywhere.
  assert.equal(english("Payna"), "Payna")
  assert.equal(english("2016–2019"), "2016–2019")
  assert.equal(
    historyPictureLabel("Chiêu 1", (vietnamese) => vietnamese),
    "Chiêu 1",
  )
})
