import assert from "node:assert/strict"
import { before, beforeEach, test } from "node:test"
import { useState } from "react"
import type { CreditedImage } from "../src/features/media/components/credit/credit-form"
import { EMPTY_CREDIT } from "../src/features/media/model/image-library"
import { button, click, render, type, waitFor, withDom } from "./fixtures/dom"
import { fakeBackend, json } from "./fixtures/network"
import { sessionRoutes, signIn } from "./fixtures/session"

let recorded: { type: string; label: string; ownerName: string; images: number }[]
const backend = fakeBackend(sessionRoutes({ capabilities: ["media:write"] }), ({ pathname, body }) => {
  if (pathname === "/admin/media/recorded-sources") return json(recorded)
  if (pathname === "/admin/media/credits") {
    const { images } = body as { images: { assetId: string }[] }
    return json({ saved: images.map(({ assetId }) => assetId), changed: [] })
  }
})
withDom({ globals: () => ({ fetch: backend.fetch }) })
before(signIn)
beforeEach(() => {
  recorded = [
    { type: "OFFICIAL", label: "Trang chủ", ownerName: "Garena", images: 9 },
    { type: "GAME_CLIENT", label: "Trong game", ownerName: "Garena", images: 4 },
  ]
  backend.requests.length = 0
})

const image = (id: string, origin?: string): CreditedImage => ({
  id,
  currentVersionId: `${id}-v`,
  semanticType: "ITEM_ICON",
  sources: origin ? [{ type: "OTHER", label: origin, ownerName: null }] : [],
})
async function show(images: CreditedImage[]) {
  const { CreditForm } = await import("../src/features/media/components/credit/credit-form")
  const Screen = () => {
    const [draft, setDraft] = useState(EMPTY_CREDIT)
    return <CreditForm images={images} draft={draft} onDraft={setDraft} action="Ghi" />
  }
  await render(<Screen />)
  await waitFor(() => backend.requests.some(({ pathname }) => pathname === "/admin/media/recorded-sources"))
}
const choices = () => [...document.querySelectorAll(".crf-choice")].map((node) => node.textContent)
const field = (label: string) =>
  [...document.querySelectorAll("label")].find((node) => node.textContent?.startsWith(label))?.querySelector("input")
const sent = () => backend.requests.find(({ pathname }) => pathname === "/admin/media/credits")?.body

test("images that name their origin only ask who owns them, each owner once", async () => {
  await show([image("a", "Fandom"), image("b", "Wiki")])

  assert.deepEqual(choices(), ["Garena", "Chủ sở hữu khác"])
  assert.equal(field("Lấy từ"), undefined)
})

test("saving without a source says what is missing and sends nothing", async () => {
  await show([image("a")])

  await click(button("Ghi"))

  assert.ok(document.querySelector('[role="alert"]')?.textContent)
  assert.equal(sent(), undefined)
})

test("where no source was recorded yet the fields stand open, and what was typed can be chosen for the next images", async () => {
  recorded = []
  await show([image("a")])

  await type(await waitFor(() => field("Chủ sở hữu")), "Garena")
  await type(field("Lấy từ")!, "Trang chủ")
  await click(button("Ghi"))
  await waitFor(sent)

  assert.deepEqual(sent(), {
    images: [{ assetId: "a", versionId: "a-v" }],
    source: { type: "OTHER", label: "Trang chủ", ownerName: "Garena", url: null },
  })
  await waitFor(() => choices()[0] === "Trang chủGarena")
  assert.equal(document.querySelector<HTMLInputElement>(".crf-choice input")?.checked, true)
})
