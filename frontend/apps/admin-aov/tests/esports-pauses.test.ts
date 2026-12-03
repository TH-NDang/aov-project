import assert from "node:assert/strict"
import { test } from "node:test"
import type { GameContent, VodPause } from "@aov/community-contracts"
import {
  pauseChange,
  pauseRefusal,
  pauseSpans,
  pauseStartRefusal,
  removePauseChange,
} from "../src/features/esports/model/pauses"
import type { GameChapter } from "../src/features/esports/model/series-vod"

/** A game with its 0:00 at ▸21:40 and fifteen minutes on its clock; with these pauses it ends at ▸36:40 and later. */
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

const contentWith = (pauses: VodPause[]) => ({ timeline: { events: [], pauses } }) as unknown as GameContent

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

test("a stretch of video is refused as a pause when it is empty, overlaps another or pushes into the next game", () => {
  const pause = { atSeconds: 300, durationSeconds: 60 }
  const chapter = chapterWith([pause])
  assert.equal(pauseRefusal(chapter, 1500, 1500), "Lúc chạy lại phải sau lúc dừng.")
  assert.equal(pauseRefusal(chapter, 1580, 1610), "Trùng đoạn tạm dừng lúc 5:00 (▸26:40–▸27:40).")
  assert.equal(pauseRefusal(chapter, 1580, 1610, { except: pause }), null, "a pause may overlap the one it replaces")
  assert.equal(pauseRefusal(chapter, 1400, 1430, { nextFrom: 2300 }), null, "thirty seconds still fit")
  assert.equal(pauseRefusal(chapter, 1400, 1450, { nextFrom: 2300 }), "Ván sẽ lấn sang ván sau, bắt đầu ở ▸38:20.")
})

test("a pause written where another ends makes that one longer, and the undo makes it short again", () => {
  const chapter = chapterWith([{ atSeconds: 300, durationSeconds: 60 }])
  const change = pauseChange(chapter, null, 1660, 1690)
  assert.equal(change.text, "Đã ghi tạm dừng lúc 5:00, dừng 1:30")
  const after = change.apply(contentWith(chapter.sync.pauses))
  assert.deepEqual(after.timeline?.pauses, [{ atSeconds: 300, durationSeconds: 90 }])
  assert.deepEqual(change.revert!(after).timeline?.pauses, [{ atSeconds: 300, durationSeconds: 60 }])
})

test("a pause after another is written at the clock the game shows once the first is over", () => {
  const chapter = chapterWith([{ atSeconds: 300, durationSeconds: 60 }])
  const change = pauseChange(chapter, null, 1760, 1790)
  assert.equal(change.text, "Đã ghi tạm dừng lúc 6:40, dừng 0:30")
  assert.deepEqual(change.apply(contentWith(chapter.sync.pauses)).timeline?.pauses, [
    { atSeconds: 300, durationSeconds: 60 },
    { atSeconds: 400, durationSeconds: 30 },
  ])
})

test("removing one of two equal pauses keeps the other", () => {
  const pause = { atSeconds: 300, durationSeconds: 60 }
  const change = removePauseChange(pause)
  assert.equal(change.text, "Đã xóa đoạn tạm dừng lúc 5:00")
  const after = change.apply(contentWith([pause, { ...pause }]))
  assert.deepEqual(after.timeline?.pauses, [pause])
  assert.deepEqual(change.revert!(after).timeline?.pauses, [pause, pause])
})
