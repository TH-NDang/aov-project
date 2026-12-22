import assert from "node:assert/strict"
import { afterEach, test } from "node:test"
import type { YouTubeVideo } from "@aov/community-contracts"
import type { YouTubePlayer } from "@aov/ui/lib/youtube-player"
import { floatVideo } from "../src/features/community/components/video-float.ts"

const video = { id: "yISPe_EM4sQ", title: "Violet", shortForm: false } as YouTubeVideo
const URL_AT_72 = "https://www.youtube-nocookie.com/embed/yISPe_EM4sQ?autoplay=1&rel=0&playsinline=1&start=72"

/** A page whose browser has floating windows, or refuses them, and what was done in it. */
function browser(floats: boolean) {
  const done = { paused: 0, went: [] as string[], opened: [] as string[] }
  const frame: Record<string, unknown> = {
    style: {},
    contentWindow: { location: { replace: (url: string) => done.went.push(url) } },
  }
  const page = { title: "", body: { style: {}, append: () => {} }, createElement: () => frame }
  Object.assign(globalThis, {
    window: {
      open: (url: string) => done.opened.push(url),
      documentPictureInPicture: {
        requestWindow: () => (floats ? Promise.resolve({ document: page }) : Promise.reject(new Error("refused"))),
      },
    },
  })
  const player = { time: () => 72.4, pause: () => done.paused++ } as unknown as YouTubePlayer
  return { done, frame, player }
}

afterEach(() => {
  delete (globalThis as { window?: unknown }).window
})

test("the page itself sends the floating frame to YouTube, which plays only for a page it can name", async () => {
  const { done, frame, player } = browser(true)
  await floatVideo(video, player)
  assert.equal(frame.src, undefined)
  assert.deepEqual(done.went, [URL_AT_72])
  assert.match(String(frame.allow), /^autoplay https:\/\/www\.youtube-nocookie\.com; /)
  assert.equal(done.paused, 1)
  assert.deepEqual(done.opened, [])
})

test("a refused floating window falls back to a small window", async () => {
  const { done, player } = browser(false)
  await floatVideo(video, player)
  assert.deepEqual(done.went, [])
  assert.deepEqual(done.opened, [URL_AT_72])
})
