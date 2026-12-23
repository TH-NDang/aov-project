import assert from "node:assert/strict"
import { test } from "node:test"
import type { PatchNotePost } from "../src/features/patch-watch/patch-watch-api"
import { groupPosts, patchOfGroup, titleDay } from "../src/features/today/post-groups"

type Overview = Parameters<typeof patchOfGroup>[1]

let count = 0
const post = (region: PatchNotePost["region"], title: string, publishedAt: string, channel = "OFFICIAL") =>
  ({ id: `post-${++count}`, region, channel, title, publishedAt, firstSeenAt: publishedAt }) as PatchNotePost
const patch = (id: string, on: string, rulesetOrdinal: number, testOpenedOn: string | null = null) => ({
  variant: { id, rulesetOrdinal, testOpenedOn },
  release: { variantId: id, effectiveOn: on, effectiveAt: null, status: "SCHEDULED" },
})
const overview = (...patches: ReturnType<typeof patch>[]) =>
  ({
    variants: patches.map(({ variant }) => variant),
    releases: patches.map(({ release }) => release),
  }) as unknown as Overview

test("a title names its day the way each market writes it", () => {
  const near = "2026-12-09T04:00:00Z"
  assert.equal(titleDay("ĐIỀU CHỈNH GIỮA MÙA – 10.12.2026", "VN", near), "2026-12-10")
  assert.equal(titleDay("อัปเดต Hotfix 10 ธ.ค. 2026", "TH", near), "2026-12-10")
  assert.equal(titleDay("อัปเดต 10 ธันวาคม 2569", "TH", near), "2026-12-10", "Years counted from the Buddha")
  assert.equal(titleDay("12 / 10（四）伺服器不停機更新公告", "TW", near), "2026-12-10", "Taiwan writes the month first")
  assert.equal(titleDay("Patch Note 10 Desember 2026 [ID]", "ID", near), "2026-12-10")
})

test("a day without a year is the one closest to when the post went up", () => {
  assert.equal(titleDay("01 / 07（四）更新公告", "TW", "2026-12-30T04:00:00Z"), "2027-01-07")
  assert.equal(titleDay("12 / 31（四）更新公告", "TW", "2027-01-01T04:00:00Z"), "2026-12-31")
})

test("a version number is not taken for a day, and a title without one has none", () => {
  assert.equal(titleDay("Phiên bản 1.58, cập nhật 10.12.2026", "VN", "2026-12-09T04:00:00Z"), "2026-12-10")
  assert.equal(titleDay("Thông báo gia hạn sự kiện", "VN", "2026-12-09T04:00:00Z"), null)
})

test("posts of every market about one day are one entry, Vietnam's first", () => {
  const groups = groupPosts([
    post("TW", "12 / 10（四）更新公告", "2026-12-09T04:00:00Z"),
    post("VN", "ĐIỀU CHỈNH GIỮA MÙA – 10.12.2026", "2026-12-09T05:00:00Z"),
    post("TW", "體驗服 12 / 10（四) 最新更新內容", "2026-12-09T06:00:00Z", "EXPERIMENTAL"),
  ])
  assert.deepEqual(
    groups.map((group) => [group.kind, group.day, group.posts.map((entry) => entry.region)]),
    [
      ["PATCH", "2026-12-10", ["VN", "TW"]],
      ["TEST", "2026-12-10", ["TW"]],
    ],
  )
})

test("a notice stands alone even when it names the day of a patch", () => {
  const groups = groupPosts([
    post("VN", "THÔNG BÁO XỬ PHẠT VI PHẠM NGÀY 10/12/2026", "2026-12-11T04:00:00Z"),
    post("VN", "ĐIỀU CHỈNH GIỮA MÙA – 10.12.2026", "2026-12-09T04:00:00Z"),
  ])
  assert.deepEqual(
    groups.map((group) => group.kind),
    ["NOTICE", "PATCH"],
  )
})

test("an official post belongs to the patch going live that day, whatever market plans it", () => {
  const [group] = groupPosts([post("VN", "ĐIỀU CHỈNH GIỮA MÙA – 10.12.2026", "2026-12-09T04:00:00Z")])
  const known = overview(patch("mid-season", "2026-12-10", 13), patch("older", "2026-11-26", 12))
  assert.equal(patchOfGroup(group!, known)?.id, "mid-season")
  assert.equal(patchOfGroup(group!, overview(patch("older", "2026-11-26", 12))), undefined, "Not recorded yet")
})

test("a post of the test server belongs to the build that was open then and not yet live", () => {
  const known = overview(patch("season", "2027-01-07", 14, "2026-12-01"), patch("live", "2026-11-17", 11, "2026-11-03"))
  const groupOn = (title: string, at: string) => groupPosts([post("TW", title, at, "EXPERIMENTAL")])[0]!
  assert.equal(patchOfGroup(groupOn("體驗服 12 / 17", "2026-12-16T04:00:00Z"), known)?.id, "season")
  assert.equal(patchOfGroup(groupOn("體驗服 11 / 10", "2026-11-10T04:00:00Z"), known)?.id, "live")
  assert.equal(patchOfGroup(groupOn("體驗服 11 / 24", "2026-11-23T04:00:00Z"), known), undefined, "Between two builds")
})
