import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"
import { Component, type ReactNode } from "react"
import { button, click, render, waitFor, withDom } from "./fixtures/dom"

const RELEASE = "http://localhost/admin/assets/index-one.js"
let reloads = 0
const dom = withDom({
  url: "http://localhost/admin/game-configuration",
  html: `<script type="module" src="${RELEASE}"></script><div id="root"></div>`,
  // jsdom cannot load a page anew, and its own location cannot be replaced.
  globals: () => ({ location: { pathname: "/admin/game-configuration", reload: () => void reloads++ } }),
})

const { createMemoryRouter, RouterProvider } = await import("react-router")
const { ADMIN_RELEASES, RouteError } = await import("../src/app/route-error")
const { GoneFileBoundary } = await import("@aov/ui/components/gone-file-boundary")

const goneFile = () =>
  new TypeError(
    "Failed to fetch dynamically imported module: http://localhost/admin/assets/game-configuration-page-old.js",
  )

function setOnline(online: boolean) {
  Object.defineProperty(dom.window.navigator, "onLine", { configurable: true, get: () => online })
}

beforeEach(() => {
  reloads = 0
  sessionStorage.clear()
  setOnline(true)
})

/** Admin opened on a page whose code fails to come with `error`. */
function openPage(error: unknown) {
  const router = createMemoryRouter(
    [
      {
        path: "/",
        errorElement: <RouteError />,
        children: [
          {
            path: "game-configuration",
            lazy: () => Promise.reject(error),
          },
        ],
      },
    ],
    { initialEntries: ["/game-configuration"] },
  )
  return render(<RouterProvider router={router} />)
}

test("a page whose code left with a later release loads Admin anew once", async () => {
  const { container } = await openPage(goneFile())

  await waitFor(() => container.textContent?.includes("Admin có bản mới, đang tải lại"))
  assert.equal(reloads, 1)
  assert.deepEqual(JSON.parse(sessionStorage.getItem(ADMIN_RELEASES) ?? "[]"), [RELEASE])
})

test("a tab that loaded its release anew already says so instead of going round", async () => {
  sessionStorage.setItem(ADMIN_RELEASES, JSON.stringify([RELEASE]))

  const { container } = await openPage(goneFile())

  await waitFor(() => container.textContent?.includes("Không tải được trang"))
  assert.ok(button("Tải lại trang", container))
  assert.equal(reloads, 0)
})

test("without a network the page stays and offers to load it anew", async () => {
  setOnline(false)

  const { container } = await openPage(goneFile())

  await waitFor(() => container.textContent?.includes("Không tải được trang"))
  assert.equal(reloads, 0)
})

test("another error of a page keeps its message and does not load Admin anew", async () => {
  const { container } = await openPage(new Error("The server answered 500."))

  await waitFor(() => container.textContent?.includes("Trang gặp lỗi"))
  assert.ok(container.textContent?.includes("The server answered 500."))
  assert.equal(reloads, 0)
})

function Throws({ error }: { error: unknown }): ReactNode {
  throw error
}

function pageGone(holds?: () => boolean) {
  return (
    <GoneFileBoundary
      storageKey="test-releases"
      place="/one"
      holds={holds}
      leaving={<p>leaving</p>}
      failed={(loadPageAnew) => (
        <button type="button" onClick={loadPageAnew}>
          Load anew
        </button>
      )}
    >
      <Throws error={goneFile()} />
    </GoneFileBoundary>
  )
}

test("a shared page whose code is gone loads the page anew once", async () => {
  const { container } = await render(pageGone())

  await waitFor(() => container.textContent?.includes("leaving"))
  assert.equal(reloads, 1)
})

test("a shared page that would lose something waits for the reader to load it anew", async () => {
  const { container } = await render(pageGone(() => true))

  await waitFor(() => button("Load anew", container))
  assert.equal(reloads, 0)
  await click(button("Load anew", container))
  assert.equal(reloads, 1)
})

class Catches extends Component<{ children: ReactNode }, { caught: unknown }> {
  state = { caught: null as unknown }
  static getDerivedStateFromError(caught: unknown) {
    return { caught }
  }
  render() {
    return this.state.caught ? <p>caught {String((this.state.caught as Error).message)}</p> : this.props.children
  }
}

test("another error of a shared page goes on to the boundary above", async () => {
  const { container } = await render(
    <Catches>
      <GoneFileBoundary storageKey="test-releases" place="/one" failed={() => null}>
        <Throws error={new Error("A bug.")} />
      </GoneFileBoundary>
    </Catches>,
  )

  await waitFor(() => container.textContent?.includes("caught A bug."))
  assert.equal(reloads, 0)
})

test("going to another page draws it afresh", async () => {
  sessionStorage.setItem("test-releases", JSON.stringify([RELEASE]))
  const page = (place: string, child: ReactNode) => (
    <GoneFileBoundary storageKey="test-releases" place={place} failed={() => <p>did not load</p>}>
      {child}
    </GoneFileBoundary>
  )
  const view = await render(page("/one", <Throws error={goneFile()} />))
  await waitFor(() => view.container.textContent?.includes("did not load"))

  await view.rerender(page("/two", <p>another page</p>))

  await waitFor(() => view.container.textContent?.includes("another page"))
})
