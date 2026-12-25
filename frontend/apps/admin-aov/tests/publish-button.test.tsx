import assert from "node:assert/strict"
import { test } from "node:test"
import * as React from "react"
import { act } from "react"
import { createWindow, installWindow } from "./fixtures/dom"

async function withButton(
  props: Partial<
    React.ComponentProps<typeof import("../src/features/publishing/components/workspace/publish-button").PublishButton>
  >,
  run: (ui: {
    document: Document
    click: (element: Element | null | undefined) => Promise<void>
    trigger: () => HTMLButtonElement
    calls: string[]
    rerender: (next: typeof props) => Promise<void>
  }) => Promise<void>,
) {
  const dom = createWindow("http://localhost/hero/a")
  Object.defineProperty(dom.window, "matchMedia", {
    value: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
  })
  let restoreGlobals = () => {}
  restoreGlobals = installWindow(dom.window)
  // Radix and React Router decide how to behave when first imported, so they must see the DOM above.
  const { createRoot } = await import("react-dom/client")
  const { MemoryRouter } = await import("react-router")
  const { PublishButton } = await import("../src/features/publishing/components/workspace/publish-button")
  const calls: string[] = []
  const root = createRoot(dom.window.document.getElementById("root")!)
  const render = (next: typeof props) =>
    act(async () =>
      root.render(
        <MemoryRouter>
          <PublishButton
            busy={false}
            publishing={false}
            blockers={[]}
            failure=""
            onDismissFailure={() => calls.push("dismiss")}
            onFix={({ key }) => calls.push(`fix:${key}`)}
            onPublish={() => calls.push("publish")}
            {...next}
          />
        </MemoryRouter>,
      ),
    )
  await render(props)
  try {
    await run({
      document: dom.window.document,
      calls,
      rerender: render,
      trigger: () => dom.window.document.querySelector<HTMLButtonElement>("#root button")!,
      click: (element) =>
        act(async () => {
          assert.ok(element, "element to click")
          element.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }))
        }),
    })
  } finally {
    await act(async () => root.unmount())
    restoreGlobals()
    dom.window.close()
  }
}

const panel = (document: Document) => document.querySelector('[aria-label="Điều kiện xuất bản"]')

test("with nothing in the way, one click publishes and opens nothing", async () => {
  await withButton({}, async ({ document, click, trigger, calls }) => {
    await click(trigger())
    assert.ok(calls.includes("publish"))
    assert.equal(panel(document), null)
  })
})

test("a blocked click does not publish, and says what is missing and where to fix it", async () => {
  await withButton(
    {
      blockers: [
        { key: "OVERVIEW_RATINGS", message: "Bổ sung đánh giá có căn cứ." },
        { key: "PATCH", message: "Xuất bản patch trước." },
      ],
      patch: { to: "/game-configuration", code: "2026-10-30", canPublish: true },
    },
    async ({ document, click, trigger, calls }) => {
      await click(trigger())
      assert.equal(calls.includes("publish"), false)
      const shown = panel(document)!
      assert.match(shown.textContent!, /Xuất bản patch trước/)
      assert.match(shown.textContent!, /Mở patch 2026-10-30/)
      const fixes = [...shown.querySelectorAll("button")]
      assert.deepEqual(
        fixes.map((button) => button.textContent),
        ["Bổ sung đánh giá có căn cứ."],
      )
      await click(fixes[0])
      assert.ok(calls.includes("fix:OVERVIEW_RATINGS"))
      assert.equal(panel(document), null, "the popover closes on the way to the part")
    },
  )
})

test("a refusal from the server opens beside the button", async () => {
  await withButton({ failure: "Thiếu ảnh." }, async ({ document }) => {
    assert.match(panel(document)!.querySelector("[role=alert]")!.textContent!, /Thiếu ảnh/)
  })
})

test("a blocked button stays clickable while a busy one does not", async () => {
  const blockers = [{ key: "SKILLS" as const, message: "Thiếu chiêu." }]
  await withButton({ blockers }, async ({ trigger, rerender }) => {
    assert.equal(trigger().disabled, false)
    await rerender({ blockers, busy: true })
    assert.equal(trigger().disabled, true)
  })
})

test("baseline contexts are read season by season, because the endpoint needs a season", async () => {
  const { loadBaselineContexts } = await import("../src/features/publishing/components/import/baseline-context-form")
  const requested: string[] = []
  const contexts = await loadBaselineContexts(async <T,>(path: string) => {
    requested.push(path)
    if (path === "/admin/seasons") return [{ id: "s1" }, { id: "s2" }] as T
    return [{ contextId: path.endsWith("s1") ? "a" : "b" }] as T
  })
  assert.deepEqual(requested, [
    "/admin/seasons",
    "/admin/heroes/import/contexts?seasonId=s1",
    "/admin/heroes/import/contexts?seasonId=s2",
  ])
  assert.deepEqual(
    contexts.map((context) => context.contextId),
    ["a", "b"],
  )
})

test("a saved change counts per section, and listing roles in another order is not one", async () => {
  const { savedHeroSections } = await import("../src/features/publishing/components/patch-changes/hero-draft-changes")
  const { fixtureContent } = await import("./fixtures/hero-workspace-data")
  const changed = structuredClone(fixtureContent)
  changed.PROFILE!.roles = [...changed.PROFILE!.roles].reverse()
  assert.deepEqual(savedHeroSections({ before: fixtureContent, after: changed }), [])
  changed.SKILLS!.skills[0]!.translations[0]!.name = "Edited"
  assert.deepEqual(savedHeroSections({ before: fixtureContent, after: changed }), ["SKILLS"])
})
