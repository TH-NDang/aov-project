import assert from "node:assert/strict"
import { test } from "node:test"
import { render, waitFor, withDom } from "./fixtures/dom"

withDom()

test("an old address keeps its query and hash when it sends the reader to the moved page", async () => {
  const { createMemoryRouter, RouterProvider } = await import("react-router")
  const { MovedRedirect } = await import("../src/app/moved-redirect")
  const router = createMemoryRouter(
    [
      { path: "/image-management", element: <MovedRedirect to="/files" /> },
      { path: "/files", element: <h1>Ảnh và tệp</h1> },
    ],
    { initialEntries: ["/image-management?asset=a-1&tab=images#credit"] },
  )

  await render(<RouterProvider router={router} />)

  await waitFor(() => router.state.location.pathname === "/files")
  assert.equal(router.state.location.search, "?asset=a-1&tab=images")
  assert.equal(router.state.location.hash, "#credit")
  assert.equal(router.state.historyAction, "REPLACE", "Back does not return to the old address")
})

test("an old page that became part of another lands on that part", async () => {
  const { createMemoryRouter, RouterProvider } = await import("react-router")
  const { MovedRedirect } = await import("../src/app/moved-redirect")
  const router = createMemoryRouter(
    [
      { path: "/settings", element: <MovedRedirect to="/account" hash="#cai-dat" /> },
      { path: "/account", element: <h1>Tài khoản</h1> },
    ],
    { initialEntries: ["/settings"] },
  )

  await render(<RouterProvider router={router} />)

  await waitFor(() => router.state.location.pathname === "/account")
  assert.equal(router.state.location.hash, "#cai-dat")
  assert.equal(router.state.historyAction, "REPLACE", "Back does not return to the old address")
})

test("an old page that became one queue of another opens it, whatever else its address asked for", async () => {
  const { createMemoryRouter, RouterProvider } = await import("react-router")
  const { MovedRedirect } = await import("../src/app/moved-redirect")
  const router = createMemoryRouter(
    [
      { path: "/link-review", element: <MovedRedirect to="/?queue=names" /> },
      { path: "/", element: <h1>Hôm nay</h1> },
    ],
    { initialEntries: ["/link-review?kind=GAME_MVP"] },
  )

  await render(<RouterProvider router={router} />)

  await waitFor(() => router.state.location.pathname === "/")
  assert.equal(router.state.location.search, "?queue=names&kind=GAME_MVP")
})
