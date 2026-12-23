import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import { createMemoryRouter, RouterProvider } from "react-router"
import { legacyMediaLocation, movedMediaPart } from "../src/features/media/model/media-location"
import { render, waitFor, withDom } from "./fixtures/dom"

withDom()

const query = (text: string) => new URLSearchParams(text)

test("addresses of the former image workspace keep their search", () => {
  assert.equal(legacyMediaLocation(query("ruleset=rule&q=airi&tab=cover")), "/files?q=airi")
  assert.equal(legacyMediaLocation(query("tab=badges&q=ss&ruleset=rule")), "/skins/badges?q=ss&ruleset=rule")
  assert.equal(legacyMediaLocation(query("hero=dolia"), "badges"), "/skins/badges")
  assert.equal(legacyMediaLocation(query("")), "/files")
})

test("the parts that were tabs of the files page have addresses of their own", () => {
  assert.equal(
    movedMediaPart(query("tab=sources&collection=shop&file=a&q=price")),
    "/files/sources?q=price&collection=shop&file=a",
  )
  assert.equal(movedMediaPart(query("tab=storage")), "/system/storage")
  assert.equal(movedMediaPart(query("tab=badges&q=ss")), "/skins/badges?q=ss")
  assert.equal(movedMediaPart(query("tab=heroes&q=airi")), "/files?q=airi")
  assert.equal(movedMediaPart(query("q=airi&type=ITEM_ICON")), null, "An address without a tab asks for the images")
})

test("saved links of the former image workspace land on the page that took their part", async () => {
  const { LegacyMediaRedirect } = await import("../src/features/media/components/legacy-media-redirect")
  const router = createMemoryRouter(
    [
      { path: "/files", element: <p>Images</p> },
      { path: "/skins/badges", element: <p>Badges</p> },
      { path: "/hero/media", element: <LegacyMediaRedirect /> },
      { path: "/portraits", element: <LegacyMediaRedirect /> },
      { path: "/media/badges", element: <LegacyMediaRedirect tab="badges" /> },
    ],
    { initialEntries: ["/hero/media?tab=head&q=airi#image"] },
  )
  const shown = () => {
    const { pathname, search, hash } = router.state.location
    return pathname + search + hash
  }
  await render(<RouterProvider router={router} />)
  await waitFor(() => shown() === "/files?q=airi#image")

  for (const [from, to] of [
    ["/hero/media?tab=badges&ruleset=rule", "/skins/badges?ruleset=rule"],
    ["/portraits?q=yena", "/files?q=yena"],
    ["/media/badges?q=ss", "/skins/badges?q=ss"],
  ] as const) {
    await act(() => router.navigate(from))
    await waitFor(() => shown() === to, `${from} leads to ${to}`)
  }
})
