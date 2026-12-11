import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import type { Request } from "@/lib/api/publishing-api"
import { PortraitCutEditor } from "../src/features/media/components/characters/portrait-cut-editor"
import {
  PORTRAIT_FADE_STOPS,
  cutSource,
  frameAround,
  initialFrame,
  largestHeight,
  looksSoft,
  portraitFadeGradient,
} from "../src/features/media/model/portrait-cut"
import { button, click, render, waitFor, withDom } from "./fixtures/dom"

const dom = withDom()
const cover = { width: 1386, height: 852 }

test("a frame keeps the portrait's shape and stays inside the cover wherever it is pushed", () => {
  const frame = frameAround({ x: 1380, y: -40 }, 400, cover)

  assert.equal(frame.height, 400)
  assert.equal(frame.width, Math.round((400 * 278) / 436))
  assert.equal(frame.left + frame.width, cover.width)
  assert.equal(frame.top, 0)
  assert.equal(frameAround({ x: 600, y: 400 }, 5000, cover).height, largestHeight(cover))
  assert.equal(largestHeight({ width: 200, height: 852 }), Math.floor((200 * 436) / 278))
})

test("a face marked on the cover starts a quarter of the way down the frame", () => {
  const frame = initialFrame(cover, { x: 0.57, y: 0.35 })

  assert.ok(Math.abs(frame.left + frame.width / 2 - 0.57 * cover.width) <= 1)
  assert.ok(Math.abs(frame.top + frame.height * 0.25 - 0.35 * cover.height) <= 1)
  assert.equal(initialFrame(cover).top, 0, "Without a marked face the frame starts at the top")
})

test("a frame much smaller than the portrait is flagged as soft", () => {
  assert.equal(looksSoft(frameAround({ x: 600, y: 400 }, 230, cover)), true)
  assert.equal(looksSoft(frameAround({ x: 600, y: 400 }, 360, cover)), false)
})

test("the preview fade has every stop the server lays over the cut", () => {
  const gradient = portraitFadeGradient()

  assert.equal(gradient.match(/rgb\(/g)?.length, PORTRAIT_FADE_STOPS.length)
  assert.match(gradient, /rgb\(44 45 89 \/ 0%\) 56\.9%/)
  assert.match(gradient, /rgb\(44 45 89 \/ 97%\) 100%/)
})

test("a cut keeps the cover's credit and says where it was cut from", () => {
  const source = cutSource(
    { url: "https://lienquan.garena.vn/x", ownerName: "Garena / Liên Quân Mobile", contactUrl: null },
    { assetId: "cover-1", versionNo: 2 },
    { left: 700, top: 90, width: 216, height: 339 },
  )

  assert.equal(source.type, "OTHER")
  assert.equal(source.url, "https://lienquan.garena.vn/x")
  assert.equal(source.ownerName, "Garena / Liên Quân Mobile")
  assert.match(source.note ?? "", /cover-1 \(phiên bản 2\), khung 700,90 216×339/)
})

test("the editor sends the framed part of the cover to the server and refreshes the portrait", async () => {
  const sent: { path: string; body: Record<string, unknown> }[] = []
  const asset = (id: string, width: number, height: number, focalPoint: unknown = null) => ({
    id,
    version: 4,
    currentVersionId: `${id}-v`,
    versions: [{ id: `${id}-v`, versionNo: 2, url: `/${id}.png`, width, height, current: true, focalPoint }],
    provenance: [
      { versionId: `${id}-v`, type: "OFFICIAL", label: "Garena", ownerName: "Garena", url: "https://garena.vn" },
    ],
  })
  const request: Request = async <T,>(path: string, init?: RequestInit) => {
    if (init?.method === "POST") {
      sent.push({ path, body: JSON.parse(String(init.body)) })
      return asset("portrait", 278, 436) as T
    }
    if (path === "/admin/media/assets/portrait") return asset("portrait", 278, 436) as T
    if (path === "/admin/media/assets/cover") return asset("cover", 1386, 852, { x: 0.57, y: 0.35 }) as T
    throw new Error(`Unexpected request: ${path}`)
  }
  await render(<PortraitCutEditor portraitAssetId="portrait" coverAssetId="cover" request={request} />)

  await click(button("Cắt lại từ ảnh bìa"))
  const stage = await waitFor(() => dom.document.querySelector<HTMLElement>('[role="group"][aria-label^="Khung cắt"]'))
  const startFrame = initialFrame(cover, { x: 0.57, y: 0.35 })
  await act(async () => {
    stage.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }))
  })
  await click(button("Cắt ảnh"))
  await waitFor(() => sent.length === 1)

  assert.equal(sent[0].path, "/admin/media/assets/portrait/cuts")
  assert.deepEqual(
    { ...sent[0].body, source: undefined },
    {
      expectedVersion: 4,
      fromAssetId: "cover",
      fromVersionId: "cover-v",
      frame: { ...startFrame, left: startFrame.left + 14 },
      width: 278,
      height: 436,
      finish: "PORTRAIT_FADE",
      source: undefined,
    },
  )
  assert.equal((sent[0].body.source as { ownerName: string }).ownerName, "Garena")
  await waitFor(() => button("Cắt lại từ ảnh bìa"), "The editor closes after the cut")
})
