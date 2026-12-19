import { setFetch } from "./fixtures/dispatch-fetch"
import assert from "node:assert/strict"
import { test } from "node:test"
import { lookupTikTokVideo } from "../src/features/videos/video-api"

const link = "https://www.tiktok.com/@kenhmau/video/7400000000000000001"

test("a TikTok link brings its title and creator from TikTok's oEmbed answer, sent without cookies", async () => {
  const sent: { url: string; init?: RequestInit }[] = []
  const restore = setFetch(async (input, init) => {
    sent.push({ url: String(input), init })
    return Response.json({ title: "  Combo Nakroth cơ bản  ", author_name: "Kênh mẫu" })
  })
  try {
    assert.deepEqual(await lookupTikTokVideo(link), { title: "Combo Nakroth cơ bản", channelName: "Kênh mẫu" })
    assert.equal(sent[0]?.url, `https://www.tiktok.com/oembed?url=${encodeURIComponent(link)}`)
    assert.equal(sent[0]?.init?.credentials, "omit")
  } finally {
    restore()
  }
})

test("a TikTok answer without a title, or a refused one, fills nothing", async () => {
  const answers = [Response.json({ author_name: "Kênh mẫu" }), new Response(null, { status: 404 })]
  const restore = setFetch(async () => answers.shift()!)
  try {
    assert.equal(await lookupTikTokVideo(link), null)
    assert.equal(await lookupTikTokVideo(link), null)
  } finally {
    restore()
  }
})
