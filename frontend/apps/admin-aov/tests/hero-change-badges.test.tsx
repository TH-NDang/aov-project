import assert from "node:assert/strict"
import { test } from "node:test"
import { render, withDom } from "./fixtures/dom"

withDom()

test("the kinds of a change are listed once each, in one order", async () => {
  const { curatedChangeKinds } = await import("../src/features/publishing/components/patch-changes/hero-change-badges")
  assert.deepEqual(curatedChangeKinds(["NERF", "BUFF", "BUFF"]), ["BUFF", "NERF"])
  assert.deepEqual(curatedChangeKinds(["ADJUST", "ADJUSTMENT", "BUG_FIX", "FIX"]), ["ADJUSTMENT", "FIX"])
})

test("a kind nobody knows is named as text, never as markup", async () => {
  const { ChangeKindBadge } = await import("../src/features/publishing/components/patch-changes/hero-change-badges")

  await render(<ChangeKindBadge kind={'<img src=x onerror="unsafe">'} compact />)

  assert.equal(document.querySelector("img"), null)
  assert.match(document.querySelector("[data-change-kind]")!.getAttribute("title")!, /Khác · <img/)
})
