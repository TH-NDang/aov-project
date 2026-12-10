import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import { createMemoryRouter, Outlet, RouterProvider, useLocation } from "react-router"
import { readFileTab } from "../src/features/files/file-tabs"
import { legacyMediaLocation } from "../src/features/media/model/media-location"
import { createWindow, flush, installWindow, waitFor } from "./fixtures/dom"

test("file management reads its part from the tab and falls back to public images", () => {
  assert.equal(readFileTab(new URLSearchParams("tab=heroes")), "heroes")
  assert.equal(readFileTab(new URLSearchParams("tab=badges")), "badges")
  assert.equal(readFileTab(new URLSearchParams("tab=sources")), "sources")
  assert.equal(readFileTab(new URLSearchParams("tab=head")), "images")
  assert.equal(readFileTab(new URLSearchParams()), "images")
})

test("addresses of the former image workspace keep their search and ruleset in file management", () => {
  assert.equal(
    legacyMediaLocation(new URLSearchParams("ruleset=rule&q=airi&tab=cover")),
    "/files?tab=heroes&q=airi&ruleset=rule",
  )
  assert.equal(legacyMediaLocation(new URLSearchParams("tab=badges&q=ss")), "/files?tab=badges&q=ss")
  assert.equal(legacyMediaLocation(new URLSearchParams("hero=dolia"), "badges"), "/files?tab=badges")
  assert.equal(legacyMediaLocation(new URLSearchParams()), "/files?tab=heroes")
})

test("saved links of the former image workspace land on their file management part", async () => {
  const dom = createWindow("http://localhost/")
  const restore = installWindow(dom.window, {})
  const { LegacyMediaRedirect } = await import("../src/features/media/components/legacy-media-redirect")
  const Files = () => {
    const location = useLocation()
    return <p data-testid="files">{location.search + location.hash}</p>
  }
  const router = createMemoryRouter(
    [
      {
        element: <Outlet />,
        children: [
          { path: "/files", element: <Files /> },
          { path: "/hero/media", element: <LegacyMediaRedirect /> },
          { path: "/portraits", element: <LegacyMediaRedirect /> },
          { path: "/media/cover", element: <LegacyMediaRedirect /> },
          { path: "/media/badges", element: <LegacyMediaRedirect tab="badges" /> },
        ],
      },
    ],
    { initialEntries: ["/hero/media?tab=head&q=airi#image"] },
  )
  const { createRoot } = await import("react-dom/client")
  const root = createRoot(dom.window.document.getElementById("root")!)
  const shown = () => dom.window.document.querySelector('[data-testid="files"]')?.textContent
  try {
    await act(async () => root.render(<RouterProvider router={router} />))
    await waitFor(() => shown() === "?tab=heroes&q=airi#image")
    for (const [from, to] of [
      ["/hero/media?tab=badges&ruleset=rule", "?tab=badges&ruleset=rule"],
      ["/portraits?q=yena", "?tab=heroes&q=yena"],
      ["/media/cover", "?tab=heroes"],
      ["/media/badges?q=ss", "?tab=badges&q=ss"],
    ]) {
      await act(async () => {
        await router.navigate(from!)
      })
      await waitFor(() => router.state.location.pathname === "/files" && shown() === to)
    }
  } finally {
    await act(async () => root.unmount())
    router.dispose()
    await flush()
    dom.window.close()
    restore()
  }
})
