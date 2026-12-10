import assert from "node:assert/strict"
import { before, test } from "node:test"
import { button, click, render, type, waitFor, withDom } from "./fixtures/dom"
import { fakeBackend, noContent } from "./fixtures/network"
import { sessionRoutes, signIn } from "./fixtures/session"
import type { PublicationOverview, Variant } from "../src/features/publishing/api/publication-overview"

const backend = fakeBackend(sessionRoutes({ capabilities: ["patch:write", "patch:publish"] }), (request) => {
  if (request.pathname === "/admin/patch-variants/next/test-server" && request.method === "PUT") return noContent()
  return undefined
})
withDom({ url: "http://localhost/game-configuration", globals: () => ({ fetch: backend.fetch }) })

before(signIn)

const variant = (testOpenedOn: string | null): Variant => ({
  id: "next",
  patchId: "patch",
  patchCode: "patch-december",
  rulesetId: "rules",
  rulesetOrdinal: 2,
  status: "DRAFT",
  seasonId: null,
  testOpenedOn,
})

const overview = (phase: string) =>
  ({
    releases: [
      {
        id: "release",
        variantId: "next",
        regionId: "vn",
        seasonId: null,
        effectiveAt: "2026-12-20T03:00:00Z",
        sourceUrl: null,
        status: "SCHEDULED",
        phase,
        effectiveOn: null,
        confirmedAt: null,
      },
    ],
  }) as unknown as PublicationOverview

const sent = () => backend.requests.filter((request) => request.pathname === "/admin/patch-variants/next/test-server")

test("an editor saves the day the test server opened the patch", async () => {
  const { PatchTestServer } = await import("../src/features/publishing/components/setup/patch-test-server")
  await render(<PatchTestServer variant={variant(null)} data={overview("UPCOMING")} />)

  assert.match(document.body.textContent ?? "", /Chưa lên máy chủ thử nghiệm/)
  await type(document.querySelector<HTMLInputElement>('input[type="date"]')!, "2026-12-05")
  await click(button("Lưu"), "save button")

  const request = await waitFor(() => sent().at(-1))
  assert.equal(request.method, "PUT")
  assert.deepEqual(request.body, { openedOn: "2026-12-05" })
})

test("a patch on the test server can be taken off it", async () => {
  const { PatchTestServer } = await import("../src/features/publishing/components/setup/patch-test-server")
  await render(<PatchTestServer variant={variant("2026-12-05")} data={overview("UPCOMING")} />)

  assert.match(document.body.textContent ?? "", /Đang thử nghiệm từ 05\/12\/2026/)
  await click(button("Bỏ khỏi trang thử nghiệm"), "clear button")

  const request = await waitFor(() => sent().at(-1))
  assert.deepEqual(request.body, { openedOn: null })
})

test("a patch every market already plays is no longer counted as on the test server", async () => {
  const { onTestServer } = await import("../src/features/publishing/components/setup/patch-test-server")

  assert.equal(onTestServer(variant("2026-12-05"), overview("UPCOMING")), true)
  assert.equal(onTestServer(variant("2026-12-05"), overview("CURRENT")), false)
  assert.equal(onTestServer(variant(null), overview("UPCOMING")), false)
})
