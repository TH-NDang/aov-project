import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import type { MapContent } from "@aov/ui/lib/battle-map"
import { button, click, menu, type, waitFor } from "./fixtures/dom"
import { gameModesTests } from "./fixtures/game-modes-page"

const modes = gameModesTests()
const { emptyMap, emptyObject } = await import("../src/features/game-modes/map/map-edit-model")

const content: MapContent = {
  ...emptyMap(),
  objects: [
    {
      ...emptyObject("STRUCTURE"),
      code: "tru-ngoai",
      name: "Trụ ngoài",
      positions: [{ key: "xanh-caesar", side: "BLUE", label: "Đường Caesar", x: 4.2, y: 40 }],
    },
  ],
  tempo: [
    { seconds: 240, phase: "Giữa trận", steps: ["Trụ hết giáp"], callouts: [] },
    { seconds: 0, phase: "Đầu trận", steps: ["Vào trận"], callouts: [] },
  ],
  terrain: [
    {
      kind: "WALL",
      outline: [
        { x: 20, y: 70 },
        { x: 26, y: 70 },
        { x: 23, y: 78 },
      ],
    },
  ],
}
const MAP = "/game-modes/5v5/map"
const calls = () => modes.writes().map(({ call }) => call)
const map = () => modes.newest<MapContent>("5v5/map").content

/** Opens the map of a mode at one of its parts, over a draft that holds the content above. */
const open = (part?: string, shown?: () => boolean) => openWith({}, part, shown)

async function openWith(changes: Partial<MapContent>, part = "objects", shown = () => !!button("Hủy bản nháp")) {
  modes.state.versions["5v5/map"] = [
    {
      revision: {
        id: "rev-1",
        revisionNo: 1,
        state: "DRAFT",
        version: 3,
        createdAt: "2026-11-27T00:00:00Z",
        updatedAt: "2026-11-27T00:00:00Z",
      },
      content: structuredClone({ ...content, ...changes }),
    },
  ]
  const page = await modes.open(`${MAP}?part=${part}`)
  await waitFor(shown, "The map is shown")
  return page
}

async function save() {
  await click(button("Lưu nháp"))
  await waitFor(() => calls().length === 1, "The draft is sent")
}

test("a place mirrored to the other side is saved with its own key, and the timeline in time order", async () => {
  await open()
  await click(button("Thêm điểm đối xứng với vị trí 1"))
  await save()

  assert.deepEqual(calls(), ["PUT /5v5/map/drafts/rev-1"])
  assert.equal((modes.writes()[0]!.body as { expectedVersion: number }).expectedVersion, 3)
  assert.deepEqual(map().objects[0]!.positions[1], {
    key: "do-rong",
    side: "RED",
    label: "Đường Rồng",
    x: 95.8,
    y: 60,
  })
  assert.deepEqual(
    map().tempo.map((moment) => moment.seconds),
    [0, 240],
  )
})

test("a wall mirrored on the terrain tab is saved right after the original", async () => {
  await open("terrain")
  await click(button("Tạo hình đối xứng ở phe kia"))
  await save()

  assert.deepEqual(map().terrain, [
    content.terrain[0],
    {
      kind: "WALL",
      outline: [
        { x: 80, y: 30 },
        { x: 74, y: 30 },
        { x: 77, y: 22 },
      ],
    },
  ])
})

test("the photographed ground is a file and a picture for each camera, saved with the map", async () => {
  await open("intro")
  const part = () => document.querySelector<HTMLElement>('section[aria-label="Ảnh phủ 3D"]')!
  const pick = async (field: HTMLInputElement, file: File) => {
    Object.defineProperty(field, "files", { configurable: true, value: [file] })
    await act(async () => {
      field.dispatchEvent(new window.Event("change", { bubbles: true }))
    })
  }
  const heights = part().querySelector<HTMLInputElement>('input[aria-label="Tệp địa hình"]')!
  await pick(heights, new File(["{}"], "sai.json"))
  await waitFor(() => part().querySelector('[role="alert"]'), "A file of something else is refused")

  const camera = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1]
  const relief = { pictures: [{ camera }], margin: 4, size: 2, low: 0, high: 5, heights: "AAAAAA==" }
  await pick(heights, new File([JSON.stringify(relief)], "dia-hinh.json"))
  const picture = await waitFor(() => part().querySelector<HTMLInputElement>('input[accept^="image"]'))
  assert.equal(part().querySelector('[role="alert"]'), null)
  await pick(picture, new File(["x"], "xanh.webp", { type: "image/webp" }))
  await waitFor(() => part().querySelector("img"), "The picture is shown")
  await click(button("Lưu nháp"))
  await waitFor(() => calls().some((call) => call.startsWith("PUT /5v5/map")), "The draft is sent")

  assert.deepEqual(map().relief, {
    ...relief,
    pictures: [{ assetId: "new-art", bareAssetId: null, camera }],
    figures: [],
  })
})

test("someone who may only read opens every entry but cannot change one", async () => {
  modes.state.capabilities = ["catalog:read"]
  await open("objects", () => !!document.querySelector(".gmd-entry"))
  assert.equal(document.querySelector<HTMLFieldSetElement>(".gmd-entry fieldset")!.disabled, true)
  assert.equal(document.querySelector(".dbr"), null)
  await menu("Thao tác khác", "Xem JSON")
  const text = await waitFor(() => document.querySelector<HTMLTextAreaElement>('textarea[aria-label="JSON"]'))
  assert.equal(text.readOnly, true)
})

test("the Wiki's wording stands beside the game's text and is offered again when that text changes", async () => {
  await openWith({
    objects: [
      {
        ...emptyObject("STRUCTURE"),
        code: "tru-trong",
        name: "Trụ trong",
        sections: [{ title: "Giới thiệu", body: "Trực chỉ nhà chính" }],
      },
    ],
    translations: { "Trực chỉ nhà chính": { "vi-VN": "Đi thẳng tới nhà chính", "en-US": "Marches on the base" } },
  })
  const field = (name: string) =>
    document.querySelector<HTMLTextAreaElement>(`[aria-label="Đoạn 1, nội dung: ${name}"]`)!
  assert.equal(field("Wiki hiện").value, "Đi thẳng tới nhà chính")

  await type(field("trong game"), "Trực chỉ trụ giữa")
  assert.equal(field("Wiki hiện").value, "")
  assert.match(document.body.textContent, /Chữ trong game đã đổi\. Bản viết lại cũ:Đi thẳng tới nhà chính/)

  await click(button("Lấy lại bản cũ"))
  await type(field("Wiki hiện"), "Đi thẳng tới trụ giữa")
  assert.doesNotMatch(document.body.textContent, /Chữ trong game đã đổi/)
  await save()
  assert.equal(map().objects[0]!.sections[0]!.body, "Trực chỉ trụ giữa")
  assert.equal(map().translations?.["Trực chỉ trụ giữa"]?.["vi-VN"], "Đi thẳng tới trụ giữa")
})

test("a mode without a map starts one from an empty page", async () => {
  await modes.open(MAP)
  await click(await waitFor(() => button("Bắt đầu trống")))

  await waitFor(() => button("Hủy bản nháp"), "The new map is shown")
  assert.deepEqual(calls(), ["POST /5v5/map/drafts"])
  assert.deepEqual(map(), emptyMap())
})
