import assert from "node:assert/strict"
import { test } from "node:test"
import { shapeOf, turnedOver, wholeScreen } from "../src/lib/watch-shape.ts"
import type { RoomBar } from "../src/lib/watch-types.ts"

/** The room in one line, as the table of the windows has it. */
function room(width: number, height: number, kind: RoomBar = "STORY") {
  const { shape, phone, video, companion, bar, density } = shapeOf(width, height, kind)
  return `${shape}${phone ? ", phone" : ""} ${video.width} × ${video.height} ${companion} ${bar} ${density}`
}

test("beside the video stands the companion, under both the bar", () => {
  assert.equal(room(1280, 593), "side 720 × 405 420 136 mid")
  assert.equal(room(1366, 633), "side 791 × 445 420 136 mid")
  assert.equal(room(1366, 768), "side 1031 × 580 335 136 short")
  assert.equal(room(1440, 789), "side 1068 × 601 372 136 short")
  assert.equal(room(1536, 730), "side 964 × 542 420 136 short")
  assert.equal(room(1920, 953), "side 1360 × 765 420 136 roomy")
  assert.equal(room(1920, 1032), "side 1500 × 844 420 136 roomy")
  assert.equal(room(2560, 1300), "side 1977 × 1112 420 136 roomy")
})

test("a smaller window beside the video is less dense in words", () => {
  assert.equal(room(1180, 820), "side 884 × 497 296 136 mid")
  assert.equal(room(1024, 690), "side 728 × 410 296 136 mid")
  assert.equal(room(900, 640), "side 604 × 340 296 136 tight")
  assert.equal(room(932, 380), "side 373 × 210 420 136 tight")
})

test("a window too tall for the companion beside it stacks", () => {
  assert.equal(room(960, 950), "stack 960 × 540 960 136 roomy")
  assert.equal(room(820, 1080), "stack 820 × 461 820 136 roomy")
  assert.equal(room(600, 900), "stack 600 × 338 600 136 roomy")
})

test("a phone stacks under its bar of tabs and one staff", () => {
  assert.equal(room(390, 664), "stack, phone 390 × 219 390 146 roomy")
  assert.equal(room(360, 640), "stack, phone 360 × 203 360 146 roomy")
  assert.equal(room(320, 568), "stack, phone 320 × 200 320 146 roomy")
})

test("a turned phone has the companion beside the video", () => {
  assert.equal(room(844, 340), "turned 512 × 288 332 52 tight")
  assert.equal(room(740, 320), "turned 476 × 268 264 52 tight")
  assert.equal(room(760, 500), "turned 496 × 279 264 52 tight")
})

test("a small phone that is turned keeps the width five faces need beside the video", () => {
  assert.equal(room(667, 331), "turned 403 × 227 264 52 tight")
  assert.equal(room(640, 320), "turned 376 × 212 264 52 tight")
  assert.equal(room(619, 320), "turned 355 × 200 264 52 tight")
})

test("a window too small to have anything beside a video of 200 px stacks", () => {
  assert.equal(room(618, 320).split(" ")[0], "stack")
  assert.equal(room(568, 320), "stack, phone 568 × 320 568 146 roomy")
  assert.equal(room(480, 300), "stack, phone 480 × 270 480 146 roomy")
})

test("from 1240 px on the companion has more room beside the video", () => {
  assert.equal(shapeOf(1239, 900, "STORY").companion, 296)
  assert.equal(shapeOf(1240, 900, "STORY").companion, 320)
})

test("on a large screen the companion grows with the window, a fifth of it up to 400", () => {
  // Windows high enough that the video is as wide as the companion lets it be.
  const least = (width: number) => shapeOf(width, Math.round(width / 1.2), "STORY").companion
  assert.deepEqual([least(1600), least(1680), least(1920), least(2200)], [320, 336, 384, 400])
})

test("a very low window keeps a video of 210 px beside its companion", () => {
  assert.equal(room(1000, 220), "side 373 × 210 420 136 tight")
})

test("the parts of the companion grow with the height of the video", () => {
  const density = (width: number, height: number) => shapeOf(width, height, "STORY").density
  assert.deepEqual([shapeOf(1200, 688, "STORY").video.height, density(1200, 688)], [500, "short"])
  assert.deepEqual([shapeOf(932, 538, "STORY").video.height, density(932, 538)], [350, "tight"])
})

test("over the video stands the line that says what match it is, which a turned phone has over its companion", () => {
  const sizes = (width: number, height: number) => {
    const { top, video, bar } = shapeOf(width, height, "STORY")
    return [top, video.height + bar]
  }
  assert.deepEqual(sizes(1536, 730), [52, 730 - 52])
  assert.deepEqual(sizes(390, 664), [48, 219 + 146])
  assert.deepEqual(sizes(844, 340), [44, 340])
})

test("a stacked room that is no phone has the whole bar, however low its window", () => {
  assert.equal(shapeOf(620, 540, "STORY").bar, 136)
})

test("the companion is never wider than 420", () => {
  assert.equal(shapeOf(3440, 1300, "STORY").companion, 420)
})

test("without times the bar is one of tabs", () => {
  assert.equal(shapeOf(1366, 633, "TABS").bar, 60)
  assert.equal(shapeOf(820, 1080, "TABS").bar, 60)
  assert.equal(shapeOf(390, 664, "TABS").bar, 56)
  assert.equal(shapeOf(844, 340, "TABS").bar, 56)
})

test("without games the video stands alone over one line", () => {
  assert.equal(room(1366, 633, "NONE"), "bare 1033 × 581 0 0 roomy")
  assert.equal(room(390, 664, "NONE"), "bare, phone 390 × 219 0 0 roomy")
  assert.equal(room(844, 340, "NONE"), "bare 512 × 288 0 0 roomy")
})

test("a screen that stood upright and lies on its side has been turned", () => {
  assert.equal(turnedOver({ width: 390, height: 664 }, { width: 844, height: 340 }), true)
})

test("a screen that is set upright again has not been turned on its side", () => {
  assert.equal(turnedOver({ width: 844, height: 340 }, { width: 390, height: 664 }), false)
})

test("a screen that lay on its side before has not been turned", () => {
  assert.equal(turnedOver({ width: 740, height: 320 }, { width: 844, height: 340 }), false)
})

test("a keyboard that takes the half of an upright screen does not turn it", () => {
  assert.equal(turnedOver({ width: 390, height: 664 }, { width: 390, height: 300 }), false)
})

test("the chat of a live broadcast stands beside the video on a wide window and under it on a phone", () => {
  assert.equal(room(1440, 789, "CHAT"), "side 1120 × 630 320 0 roomy")
  assert.equal(room(390, 664, "CHAT"), "stack, phone 390 × 219 390 0 roomy")
  assert.equal(room(844, 390, "CHAT"), "turned 580 × 326 264 0 tight")
})

test("a phone on its side gives the room the whole screen, and the bar at the bottom gives way", () => {
  assert.equal(wholeScreen({ width: 844, height: 390 }), true)
  assert.equal(wholeScreen({ width: 667, height: 375 }), true)
})

test("an upright phone and a wide window keep the bar at the bottom where they have one", () => {
  assert.equal(wholeScreen({ width: 390, height: 844 }), false)
  assert.equal(wholeScreen({ width: 1280, height: 720 }), false)
})
