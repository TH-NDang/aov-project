import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { onlyCrossChecks, sourcesToSave } from "../src/features/publishing/model/release-dates"

describe("release sources of the form", () => {
  it("drops empty rows and keeps the order the editor gave", () => {
    const result = sourcesToSave([
      { kind: "PATCH_NOTE", url: " https://lienquan.garena.vn/a ", note: "" },
      { kind: "CROSS_CHECK", url: "", note: "" },
      { kind: "CROSS_CHECK", url: "https://fandom.example/b", note: "Fandom" },
    ])

    assert.deepEqual(result, {
      sources: [
        { kind: "PATCH_NOTE", url: "https://lienquan.garena.vn/a", note: null },
        { kind: "CROSS_CHECK", url: "https://fandom.example/b", note: "Fandom" },
      ],
    })
  })

  it("names the row whose link is not a web address", () => {
    assert.deepEqual(sourcesToSave([{ kind: "OTHER", url: "patch notes", note: "x" }]), {
      problem: "Nguồn 1 cần một liên kết http(s).",
    })
  })

  it("does not let cross-checks alone stand for the market's date", () => {
    assert.equal(onlyCrossChecks([{ kind: "CROSS_CHECK", url: "https://fandom.example" }]), true)
    assert.equal(
      onlyCrossChecks([
        { kind: "CROSS_CHECK", url: "https://fandom.example" },
        { kind: "OFFICIAL_VIDEO", url: "https://youtu.be/x" },
      ]),
      false,
    )
  })
})
