import assert from "node:assert/strict"
import test from "node:test"

import { freshVideos, isRecentVideo, libraryTitle, publishedAgo, videosByYear } from "../src/lib/video-library.ts"

const now = Date.parse("2026-12-09T12:00:00Z")
const garena = { title: "Garena Liên Quân Mobile" }
const daysAgo = (days) => new Date(now - days * 86_400_000).toISOString()

test("a title loses the channel name its upload ends with and the emoji around it", () => {
  assert.equal(
    libraryTitle({ title: "🔮 TÂM ĐIỂM TƯỚNG | EVITA - TẠO VẬT HẮC ÁM 🔮 - Garena Liên Quân Mobile", channel: garena }),
    "TÂM ĐIỂM TƯỚNG | EVITA - TẠO VẬT HẮC ÁM",
  )
  assert.equal(
    libraryTitle({ title: "▎Rimuru Tempest sẽ đến vào ngày mai! 💧 - Garena Liên Quân Mobile", channel: garena }),
    "Rimuru Tempest sẽ đến vào ngày mai!",
  )
})

test("a title keeps the channel's words where they are not its ending", () => {
  assert.equal(
    libraryTitle({ title: "Phim tài liệu kỷ niệm 10 năm Liên Quân Mobile", channel: garena }),
    "Phim tài liệu kỷ niệm 10 năm Liên Quân Mobile",
  )
  assert.equal(libraryTitle({ title: "Garena Liên Quân Mobile", channel: garena }), "Garena Liên Quân Mobile")
})

test("a title made only of emoji stays as it came", () => {
  assert.equal(libraryTitle({ title: "🔥🔥", channel: garena }), "🔥🔥")
})

test("a video is recent within its days and old after them", () => {
  assert.equal(isRecentVideo({ publishedAt: daysAgo(29) }, 30, now), true)
  assert.equal(isRecentVideo({ publishedAt: daysAgo(31) }, 30, now), false)
})

test("each category keeps its own videos for as long as they stay news", () => {
  const videos = [
    { id: "match", category: "ESPORTS", publishedAt: daysAgo(40) },
    { id: "guide", category: "GUIDE", publishedAt: daysAgo(40) },
    { id: "old guide", category: "GUIDE", publishedAt: daysAgo(400) },
    { id: "hero", category: "HERO", publishedAt: daysAgo(300) },
  ]
  assert.deepEqual(
    freshVideos(videos, now).map((video) => video.id),
    ["guide", "hero"],
  )
})

test("a list is cut where its years change, in its own order", () => {
  const parts = videosByYear([
    { id: "a", publishedAt: "2026-11-02T10:00:00Z" },
    { id: "b", publishedAt: "2026-01-02T10:00:00Z" },
    { id: "c", publishedAt: "2025-07-02T10:00:00Z" },
  ])
  assert.deepEqual(
    parts.map((part) => [part.year, part.videos.map((video) => video.id)]),
    [
      [2026, ["a", "b"]],
      [2025, ["c"]],
    ],
  )
})

test("a video's age is told in round words, and a day without its hour never in hours", () => {
  const now = Date.parse("2027-01-02T13:00:00Z")
  assert.equal(publishedAgo("2026-12-16T10:00:00Z", "vi-VN", now), "2 tuần trước")
  assert.equal(publishedAgo("2026-07-19T06:00:00Z", "en-US", now), "5 months ago")
  assert.equal(publishedAgo("2027-01-02T10:00:00Z", "vi-VN", now), "3 giờ trước")
  assert.equal(publishedAgo("2027-01-02", "vi-VN", now), "Hôm nay")
  assert.equal(publishedAgo("2026-12-29", "vi-VN", now), "4 ngày trước")
})
