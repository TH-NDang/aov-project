import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"
import { act } from "react"
import { createMemoryRouter, RouterProvider, useSearchParams } from "react-router"
import { catalogOverview } from "./fixtures/catalog-overview"
import { render, withDom } from "./fixtures/dom"

const dom = withDom()
beforeEach(() => dom.window.localStorage.clear())

/** A page that reads its season and patch from the address, as every catalog does. */
async function open(address: string) {
  const { useCatalogScopePreference } =
    await import("../src/features/publishing/components/catalog/catalog-scope-memory")
  function Page() {
    const [params] = useSearchParams()
    const { seasonId, variantId } = useCatalogScopePreference(catalogOverview, {
      seasonId: params.get("season") ?? "",
      variantId: params.get("patch") ?? "",
    })
    return <output>{`${seasonId} ${variantId}`.trim()}</output>
  }
  const router = createMemoryRouter([{ path: "*", element: <Page /> }], { initialEntries: [address] })
  await render(<RouterProvider router={router} />)
  return {
    go: (to: string) => act(() => router.navigate(to)),
    scope: () => dom.document.querySelector("output")!.textContent,
  }
}

test("a page without a patch in its address opens the one last looked at", async () => {
  const page = await open("/items?patch=patch-old")

  await page.go("/arcana")

  assert.equal(page.scope(), "season-old patch-old")
})

test("a patch in the address wins over the one last looked at", async () => {
  const page = await open("/items?patch=patch-old")

  await page.go("/arcana?patch=patch-current")

  assert.equal(page.scope(), "patch-current")
})

test("a season is remembered without a patch", async () => {
  const page = await open("/items?patch=patch-current")

  await page.go("/items?season=season-old")
  await page.go("/spells")

  assert.equal(page.scope(), "season-old")
})

test("a patch that is gone is not remembered", async () => {
  const page = await open("/items?patch=patch-deleted")

  await page.go("/arcana")

  assert.equal(page.scope(), "")
})
