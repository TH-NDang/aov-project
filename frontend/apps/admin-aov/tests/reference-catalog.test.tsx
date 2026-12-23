import assert from "node:assert/strict"
import { test } from "node:test"
import { withWarehouseUi } from "./fixtures/warehouse-ui"

test("compact references use real identities, all translations and lazy media in the selected ruleset", async () => {
  await withWarehouseUi(async ({ requests }) => {
    const { referenceCatalogApi } = await import("../src/features/terminology/reference-api")
    const references = await referenceCatalogApi.list()
    assert.equal(references[0].id, "item-uuid")
    assert.equal(references[0].iconAssetId, "item-icon")
    assert.deepEqual(
      references[0].translations.map((text) => text.locale),
      ["vi-VN", "en-US"],
    )
    assert.equal(references[0].autoMatch, false)
    assert.equal(references[0].destinations?.admin, "/items?item=item-uuid&ruleset=standard")
    assert.ok(requests.includes("/admin/reference-catalog"))
    assert.equal(requests.filter((path) => path.startsWith("/admin/media/")).length, 0)
    assert.equal(
      requests.some((path) => path.includes("resources")),
      false,
    )
    await referenceCatalogApi.list("regional")
    assert.ok(requests.includes("/admin/reference-catalog?rulesetId=regional"))
    assert.equal(requests.filter((path) => path.startsWith("/admin/reference-catalog")).length, 2)
    assert.equal(
      requests.some((path) => /^\/admin\/(items|heroes|rulesets)(\?|$)/.test(path)),
      false,
    )
  })
})
