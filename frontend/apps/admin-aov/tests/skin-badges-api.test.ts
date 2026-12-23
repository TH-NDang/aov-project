import assert from "node:assert/strict"
import { test } from "node:test"
import { QueryClient } from "@tanstack/react-query"
import { badgeKeys, createSkinBadgesApi } from "../src/features/media/api/skin-badges-api"
import { badgeGroupKeys } from "../src/features/media/api/skin-badge-groups-api"
import { invalidateHeroCatalogs } from "../src/features/publishing/api/publishing-cache"

test("a change to a hero refreshes every cached read of the badges its skins wear, and nothing unrelated", async () => {
  const cache = new QueryClient()
  const keys = [
    ["publishing-heroes", "infinite"],
    badgeKeys.library("rule", "en-US"),
    badgeKeys.skins("badge", "rule", "vi-VN"),
    badgeKeys.selected("en-US", "ss"),
    badgeGroupKeys.all("vi-VN"),
  ]
  for (const key of [...keys, ["unrelated"]]) cache.setQueryData(key, {})

  await invalidateHeroCatalogs(cache)

  for (const key of keys) assert.equal(cache.getQueryState(key)?.isInvalidated, true, key.join("/"))
  assert.equal(cache.getQueryState(["unrelated"])?.isInvalidated, false)
  cache.clear()
})

test("all badges are read page after page until the last one", async () => {
  const pages: (string | null)[] = []
  const api = createSkinBadgesApi(async <T>(path: string) => {
    const query = new URL(path, "http://fixture").searchParams
    pages.push(query.get("page"))
    const items = query.get("page") === "0" ? [{ id: "a" }, { id: "b" }] : [{ id: "c" }]
    return { items, page: Number(query.get("page")), size: 2, totalElements: 3 } as T
  })

  const badges = await api.allBadges("rule", "vi-VN")

  assert.deepEqual(
    badges.map((badge) => badge.id),
    ["a", "b", "c"],
  )
  assert.deepEqual(pages, ["0", "1"])
})

test("saving a badge sends all its names with the version that was read", async () => {
  const sent: { path: string; body: unknown }[] = []
  const api = createSkinBadgesApi(async <T>(path: string, init?: RequestInit) => {
    sent.push({ path, body: JSON.parse(String(init?.body)) })
    return {} as T
  })
  const translations = [
    { locale: "vi-VN", displayName: "Hữu hạn", iconAssetId: "vn-icon" },
    { locale: "en-US", displayName: "Limited", iconAssetId: null },
  ]

  await api.saveBadge({ kind: "EVENT", translations }, { id: "badge", version: 7 } as never)

  assert.deepEqual(sent, [
    { path: "/admin/skin-badges/badge", body: { expectedVersion: 7, kind: "EVENT", translations } },
  ])
})
