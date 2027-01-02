import assert from "node:assert/strict"
import { test } from "node:test"
import { act } from "react"
import { answerConfirm, button, choose, click, flush, menu, type, waitFor } from "./fixtures/dom"
import { made, machineBuild, machineBuildsPageTests, pick, SIX, storedRun } from "./fixtures/machine-builds-page"

const machine = machineBuildsPageTests()

const listed = () => [...document.querySelectorAll<HTMLElement>("[data-entry]")].map((link) => link.dataset.entry)
const opened = () => document.querySelector("h1.etp-name")?.textContent
const shown = () => document.querySelector(".etp-page")?.textContent ?? ""
const toast = () => document.querySelector<HTMLElement>("[data-sonner-toast]")
const option = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((entry) => entry.textContent?.startsWith(name))
const change = () => document.querySelector<HTMLSelectElement>('select[aria-label="So với bản trước"]')!
const only = (...builds: ReturnType<typeof machineBuild>[]) => (machine.state.runs = [storedRun("s1", builds)])

/** Gives the page a file to import, as choosing one in the browser does. */
async function give(content: string) {
  const field = document.querySelector<HTMLInputElement>('input[type="file"]')!
  Object.defineProperty(field, "files", { value: [{ name: "builds.json", text: async () => content }] })
  await act(async () => field.dispatchEvent(new window.Event("change", { bubbles: true })))
  await flush()
}

test("builds stand by the name of their hero, the first that waits open beside them", async () => {
  machine.state.runs[0]!.builds[1]!.status = "APPROVED"
  const page = await machine.open()

  assert.deepEqual(listed(), ["a", "e", "y"])
  assert.equal(page.param("build"), "e")
  assert.equal(opened(), "Erin")
})

test("a phone lists the builds and opens none by itself", async () => {
  const page = await machine.open("/machine-builds", { phone: true })

  assert.equal(page.param("build"), null)
  assert.equal(opened(), undefined)
})

test("approving a build saves it and opens the next one that waits", async () => {
  await machine.open()
  await click(button("Duyệt"), "approve")

  await waitFor(() => machine.build("a").status === "APPROVED")
  await waitFor(() => opened() === "Erin")
  assert.match(toast()?.textContent ?? "", /Đã duyệt build của Aya/)
})

test("a decision is taken back from its notice", async () => {
  await machine.open()
  await click(button("Bỏ build này"), "reject")
  await waitFor(() => machine.build("a").status === "REJECTED")

  await click(button("Hoàn tác"), "undo")
  await waitFor(() => machine.build("a").status === "WAITING")
})

test("an item picked for a slot is saved and no longer given the machine's reasons", async () => {
  await machine.open()
  await click(button("Món ô 2"), "slot 2")
  await click(await waitFor(() => option("Trượng băng")), "staff")

  await waitFor(() => machine.build("a").items[1] === "staff")
  await waitFor(() => shown().includes("Người duyệt chọn món này thay cho máy."))
})

test("under the mouse a slot tells what its item gives, until it is pressed to change it", async () => {
  await machine.open()
  const slot = button("Món ô 2")!
  const told = () => document.querySelector('[data-slot="hover-card-content"]')?.textContent ?? ""
  await act(async () => slot.dispatchEvent(new window.MouseEvent("pointerover", { bubbles: true })))

  await waitFor(() => told().includes("+1100 Máu tối đa"))
  assert.match(told(), /Nội tại duy nhất – Chúc phúc: Hồi máu khi đánh lính\./)
  await click(slot, "slot 2")
  await waitFor(() => !!option("Trượng băng") && !told())
})

test("the machine's own build is put back with one press", async () => {
  only(machineBuild("a", "aya", { items: ["walkers", ...SIX.slice(1)] }))
  await machine.open()
  await click(button("Lấy lại build của máy"), "machine's build")

  await waitFor(() => machine.build("a").items[0] === "boots")
})

test("an item worth a try takes the place of the one it is weighed against", async () => {
  const trial = { itemId: "staff", replaces: "spear", rankBefore: 20, rankAfter: 4, damage: 6, toughness: 0 }
  only(machineBuild("a", "aya", { made: made({ tries: [trial] }) }))
  await machine.open()
  await click(button("Đổi vào build"), "take the trial")

  await waitFor(() => machine.build("a").items[2] === "staff")
})

test("the list is narrowed to the builds that hold an item of the new version", async () => {
  const withNew = made({ picks: SIX.map((id) => pick(id, { fresh: id === "bow" })) })
  only(machineBuild("a", "aya"), machineBuild("e", "erin", { made: withNew }))
  await machine.open()
  await choose(change(), "new")

  await waitFor(() => listed().join() === "e")
})

test("approving together lets through only the waiting builds the list shows", async () => {
  machine.state.runs[0]!.builds.push(machineBuild("e2", "erin", { damageKind: "MAGICAL" }))
  await machine.open()
  await type(document.querySelector<HTMLInputElement>('input[aria-label="Tìm tướng"]')!, "erin")
  await click(await waitFor(() => button("Duyệt 2 build")), "approve listed")
  await answerConfirm("Duyệt 2 build")

  await waitFor(() => machine.build("e").status === "APPROVED" && machine.build("e2").status === "APPROVED")
  assert.equal(machine.build("y").status, "WAITING")
})

test("a file of builds is imported and its run opened", async () => {
  const page = await machine.open()
  await give('{"code":"s1-second"}')

  await waitFor(() => page.param("run") === "s1-second")
  assert.match(toast()?.textContent ?? "", /Đã nhập 1 build/)
})

test("a file that is no JSON is refused without asking the server", async () => {
  await machine.open()
  await give("not json")

  assert.match(toast()?.textContent ?? "", /không phải tệp JSON/)
  assert.deepEqual(machine.writes(), [])
})

test("deleting a run asks first and opens the one that is left", async () => {
  machine.state.runs.push(storedRun("older", [machineBuild("old", "yorn")], "2026-s4"))
  await machine.open()
  await menu("Thao tác với lần tạo", "Xóa lần tạo")
  await answerConfirm("Xóa lần tạo")

  await waitFor(() => listed().join() === "old")
  assert.deepEqual(machine.writes(), ["DELETE /admin/machine-build-runs/s1"])
})

test("a reader sees the build and its reasons without ways to change them", async () => {
  await machine.open("/machine-builds", { readOnly: true })

  assert.match(shown(), /Bỏ qua một phần giáp của địch\. Aya gây đau chủ yếu bằng đòn thường/)
  assert.match(shown(), /có trong 9 trên 10 build của người chơi giỏi/)
  assert.equal(document.querySelector(".dbr, .rfp-place"), null)
})
