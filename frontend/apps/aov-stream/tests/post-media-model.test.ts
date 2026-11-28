import assert from "node:assert/strict"
import { test } from "node:test"
import { imageGrid, playerSource, videoEmbed, videoPoster } from "../src/features/community/model/post-media-model.ts"

test("YouTube watch, short, live and youtu.be links play in the privacy-enhanced player", () => {
  const src = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"
  for (const url of [
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10",
    "https://youtube.com/shorts/dQw4w9WgXcQ",
    "https://www.youtube.com/live/dQw4w9WgXcQ?si=abc",
    "https://youtu.be/dQw4w9WgXcQ",
    "https://m.youtube.com/watch?v=dQw4w9WgXcQ",
  ])
    assert.deepEqual(videoEmbed(url), { kind: "youtube", src }, url)
})

test("other platforms and YouTube channel links become link cards", () => {
  assert.deepEqual(videoEmbed("https://www.facebook.com/LienquanMobile/videos/123"), {
    kind: "link",
    platform: "Facebook",
    href: "https://www.facebook.com/LienquanMobile/videos/123",
  })
  assert.equal((videoEmbed("https://www.tiktok.com/@a/video/1") as { platform: string }).platform, "TikTok")
  assert.equal((videoEmbed("https://www.youtube.com/@LienQuanMobileSportsGarena") as { kind: string }).kind, "link")
})

test("malformed and non-web links are not embedded", () => {
  assert.equal(videoEmbed("not a url"), null)
  assert.equal(videoEmbed("javascript:alert(1)"), null)
  assert.equal(videoEmbed("https://www.youtube.com/watch?v=short")?.kind, "link")
})

test("a YouTube video has its own picture, large with bars or small without; other platforms have none", () => {
  const embed = videoEmbed("https://youtu.be/dQw4w9WgXcQ")!
  assert.equal(videoPoster(embed), "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg")
  assert.equal(videoPoster(embed, "mqdefault"), "https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg")
  assert.equal(videoPoster(videoEmbed("https://www.tiktok.com/@a/video/1")!), null)
})

test("a post shows three pictures at most and counts the rest on the last one", () => {
  assert.deepEqual(imageGrid(["a", "b"]), { shown: ["a", "b"], more: 0 })
  assert.deepEqual(imageGrid(["a", "b", "c"]), { shown: ["a", "b", "c"], more: 0 })
  assert.deepEqual(imageGrid(["a", "b", "c", "d"]), { shown: ["a", "b", "c"], more: 1 })
})

test("a video that starts by itself plays without sound, a pressed one with it", () => {
  const embed = { kind: "youtube" as const, src: "https://www.youtube-nocookie.com/embed/tDg0yapYuOw" }
  assert.equal(playerSource(embed, true), `${embed.src}?autoplay=1&playsinline=1&mute=1`)
  assert.equal(playerSource(embed, false), `${embed.src}?autoplay=1&playsinline=1`)
})
