import assert from "node:assert/strict"
import { test } from "node:test"
import type { GameContent, VodPause } from "@aov/community-contracts"
import { stillChange } from "../src/features/esports/model/clock-sync"
import {
  pauseChange,
  pauseRefusal,
  pauseSideChange,
  pauseSpans,
  pauseStartRefusal,
  removePauseChange,
} from "../src/features/esports/model/pauses"
import type { GameChapter } from "../src/features/esports/model/series-vod"

/** A game with its 0:00 at ▸21:40 and fifteen minutes on its clock, so it ends at ▸36:40 plus its pauses. */
function chapterWith(pauses: VodPause[]): GameChapter {
  const paused = pauses.reduce((sum, pause) => sum + Math.max(0, pause.durationSeconds), 0)
  return {
    gameId: "g1",
    number: 1,
    videoId: "R5rCsGqDJIg",
    from: 1000,
    start: 1300,
    end: 2200 + paused,
    duration: 900,
    synced: true,
    live: true,
    ended: true,
    draft: null,
    sync: { url: "", startSecond: 1300, pauses },
    winner: null,
    events: [],
  }
}

/** The game the chapter is drawn from, with a dragon at 7:00 of its clock. */
const contentOf = (chapter: GameChapter) =>
  ({
    sourceTimestampSeconds: chapter.start,
    durationSeconds: chapter.duration,
    sides: [],
    timeline: {
      pauses: chapter.sync.pauses,
      events: [{ id: "d", kind: "OBJECTIVE", atSeconds: 420, side: "BLUE", objective: "ABYSSAL_DRAGON" }],
    },
  }) as unknown as GameContent

test("the pauses of a game lie in the video in clock order, each after the ones before it", () => {
  const chapter = chapterWith([
    { atSeconds: 300, durationSeconds: 60 },
    { atSeconds: 100, durationSeconds: 30 },
    { atSeconds: 200, durationSeconds: 0 },
  ])
  assert.deepEqual(
    pauseSpans(chapter).map((span) => [span.pause.atSeconds, span.from, span.to]),
    [
      [100, 1400, 1430],
      [300, 1630, 1690],
    ],
  )
  assert.deepEqual(pauseSpans({ ...chapter, live: false }), [], "no place in the video before its 0:00 has one")
})

test("the game is refused a pause where it does not run or already stands still", () => {
  const chapter = chapterWith([{ atSeconds: 300, durationSeconds: 60 }])
  assert.equal(pauseStartRefusal({ ...chapter, live: false }, 1500), "Đặt lúc vào trận trước khi ghi tạm dừng.")
  assert.equal(pauseStartRefusal(chapter, 1200), "Tạm dừng phải sau lúc vào trận (▸21:40).")
  assert.equal(pauseStartRefusal(chapter, 2300), "Ván đã kết thúc ở ▸37:40.")
  assert.equal(pauseStartRefusal(chapter, 1620), "Chỗ này đã nằm trong đoạn tạm dừng lúc 5:00.")
  assert.equal(pauseStartRefusal(chapter, 1500), null)
})

test("a stretch of video is refused as a pause when it is empty, overlaps another or runs past the end", () => {
  const pause = { atSeconds: 300, durationSeconds: 60 }
  const chapter = chapterWith([pause])
  assert.equal(pauseRefusal(chapter, 1500, 1500), "Lúc chạy lại phải sau lúc dừng.")
  assert.equal(pauseRefusal(chapter, 1580, 1610), "Trùng đoạn tạm dừng lúc 5:00 (▸26:40–▸27:40).")
  assert.equal(pauseRefusal(chapter, 1580, 1610, { except: pause }), null, "a pause may overlap the one it replaces")
  assert.equal(pauseRefusal(chapter, 2200, 2270), "Game phải chạy lại trước lúc kết thúc (▸37:40).")
})

test("a pause written into the video keeps every later moment and the end where the video shows them", () => {
  const chapter = chapterWith([])
  const change = pauseChange(chapter, null, 1500, 1530)
  assert.equal(change.text, "Đã ghi tạm dừng lúc 3:20, dừng 30 giây")
  const after = change.apply(contentOf(chapter))
  assert.deepEqual(after.timeline?.pauses, [{ atSeconds: 200, durationSeconds: 30 }])
  assert.equal(after.timeline?.events[0]?.atSeconds, 390, "the dragon seen at ▸28:40 is at 6:30 of the game")
  assert.equal(after.durationSeconds, 870, "the game still ends at ▸36:40")
  const back = change.revert!(after)
  assert.deepEqual(back.timeline?.pauses, [])
  assert.deepEqual([back.timeline?.events[0]?.atSeconds, back.durationSeconds], [420, 900])
})

test("moving the end of a pause moves no other pause in the video", () => {
  const first = { atSeconds: 100, durationSeconds: 30 }
  const chapter = chapterWith([first, { atSeconds: 300, durationSeconds: 60 }])
  const change = pauseChange(chapter, first, 1400, 1450)
  assert.equal(change.text, "Đã sửa tạm dừng: 1:40, dừng 30 giây → 1:40, dừng 50 giây")
  const after = change.apply(contentOf(chapter))
  assert.deepEqual(after.timeline?.pauses, [
    { atSeconds: 100, durationSeconds: 50 },
    { atSeconds: 280, durationSeconds: 60 },
  ])
  assert.deepEqual(change.revert!(after).timeline?.pauses, chapter.sync.pauses)
})

test("a pause written where another ends makes that one longer, and the undo makes it short again", () => {
  const chapter = chapterWith([{ atSeconds: 300, durationSeconds: 60 }])
  const change = pauseChange(chapter, null, 1660, 1690)
  assert.equal(change.text, "Đã ghi tạm dừng lúc 5:00, dừng 1 phút 30 giây")
  const after = change.apply(contentOf(chapter))
  assert.deepEqual(after.timeline?.pauses, [{ atSeconds: 300, durationSeconds: 90 }])
  assert.deepEqual(change.revert!(after).timeline?.pauses, [{ atSeconds: 300, durationSeconds: 60 }])
})

test("removing a pause lets the clock run through it, and the undo puts it back", () => {
  const pause = { atSeconds: 300, durationSeconds: 60 }
  const chapter = chapterWith([pause])
  const change = removePauseChange(chapter, pause)
  assert.equal(change.text, "Đã xóa đoạn tạm dừng lúc 5:00")
  const after = change.apply(contentOf(chapter))
  assert.deepEqual(after.timeline?.pauses, [])
  assert.equal(after.timeline?.events[0]?.atSeconds, 480, "the dragon seen at ▸29:40 is at 8:00 of the game")
  const back = change.revert!(after)
  assert.deepEqual([back.timeline?.pauses, back.timeline?.events[0]?.atSeconds], [[pause], 420])
})

test("a game without its 0:00 in the video loses a pause by its clock alone", () => {
  const pause = { atSeconds: 300, durationSeconds: 60 }
  const chapter = { ...chapterWith([pause]), live: false }
  const change = removePauseChange(chapter, pause)
  const content = { ...contentOf(chapter), sourceTimestampSeconds: undefined }
  assert.deepEqual(change.apply(content).timeline?.pauses, [])
  assert.equal(change.apply(content).timeline?.events[0]?.atSeconds, 420)
})

test("a clock read from the screen behind the record grows the pause it stands in", () => {
  const chapter = chapterWith([{ atSeconds: 300, durationSeconds: 60 }])
  const change = stillChange(chapter, 300, 15)
  assert.equal(change.text, "Đã ghi tạm dừng lúc 5:00, dừng 1 phút 15 giây")
  assert.deepEqual(change.apply(contentOf(chapter)).timeline?.pauses, [{ atSeconds: 300, durationSeconds: 75 }])
})

test("a pause keeps the team that called it when it is moved, joined, cut short or put back", () => {
  const called: VodPause = { atSeconds: 300, durationSeconds: 60, side: "RED" }
  const chapter = chapterWith([called])
  const content = contentOf(chapter)

  const moved = pauseChange(chapter, called, 1600, 1680)
  assert.deepEqual(moved.apply(content).timeline?.pauses, [{ atSeconds: 300, durationSeconds: 80, side: "RED" }])

  const longer = pauseChange(chapter, null, 1660, 1690, "BLUE")
  assert.deepEqual(
    longer.apply(content).timeline?.pauses,
    [{ atSeconds: 300, durationSeconds: 90, side: "RED" }],
    "a pause that runs on stays the one its team called",
  )

  const removed = removePauseChange(chapter, called)
  assert.deepEqual(removed.revert!(removed.apply(content)).timeline?.pauses, [called])
})

test("a pause taken with the key carries the team named while the game stood still", () => {
  const chapter = chapterWith([])
  const after = pauseChange(chapter, null, 1500, 1530, "BLUE").apply(contentOf(chapter))
  assert.deepEqual(after.timeline?.pauses, [{ atSeconds: 200, durationSeconds: 30, side: "BLUE" }])
  const unnamed = pauseChange(chapter, null, 1500, 1530).apply(contentOf(chapter))
  assert.deepEqual(unnamed.timeline?.pauses, [{ atSeconds: 200, durationSeconds: 30 }], "no side where none is known")
})

test("naming the team that called a pause moves nothing, and the undo takes the name back", () => {
  const pause = { atSeconds: 300, durationSeconds: 60 }
  const chapter = chapterWith([pause, { atSeconds: 500, durationSeconds: 20 }])
  const content = contentOf(chapter)
  const change = pauseSideChange(pause, "BLUE", "BMG")
  assert.equal(change.text, "Đã ghi BMG xin tạm dừng lúc 5:00")
  const after = change.apply(content)
  assert.deepEqual(after.timeline?.pauses, [
    { atSeconds: 300, durationSeconds: 60, side: "BLUE" },
    { atSeconds: 500, durationSeconds: 20 },
  ])
  assert.deepEqual(after.timeline?.events, content.timeline?.events)
  assert.deepEqual(change.revert!(after).timeline?.pauses, chapter.sync.pauses)
  const cleared = pauseSideChange({ ...pause, side: "BLUE" }, null, null)
  assert.equal(cleared.text, "Đã bỏ đội xin tạm dừng lúc 5:00")
  assert.deepEqual(cleared.apply(after).timeline?.pauses?.[0], pause)
})
