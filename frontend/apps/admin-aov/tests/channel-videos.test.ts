import assert from "node:assert/strict"
import { test } from "node:test"
import {
  createChannelVideoApi,
  type ChannelVideo,
  type LibraryChannelState,
} from "../src/features/channel-videos/channel-videos-api"
import { readingError } from "../src/features/channel-videos/channel-videos-model"

function recorder() {
  const calls: { path: string; init?: RequestInit }[] = []
  const request = async <T>(path: string, init?: RequestInit) => {
    calls.push({ path, init })
    return { items: [], page: 0, size: 30, totalElements: 0 } as T
  }
  return { calls, api: createChannelVideoApi(request) }
}

const video = { id: "8f0c4f5e-1111-4a5b-9c3d-000000000001", version: 7 } as ChannelVideo

test("the list sends only the filters that are set", async () => {
  const { calls, api } = recorder()
  await api.list({}, 0)
  await api.list(
    { form: "SHORT", status: "HIDDEN", untagged: true, channel: "UCIzzawIg4eCPgZggwFzEQbQ", q: "nakroth" },
    2,
  )
  assert.equal(calls[0]?.path, "/admin/videos?page=0&size=30")
  assert.equal(
    calls[1]?.path,
    "/admin/videos?page=2&size=30&status=HIDDEN&form=SHORT&untagged=true&channel=UCIzzawIg4eCPgZggwFzEQbQ&q=nakroth",
  )
})

test("creators' channels are asked for by their kind and added as one", async () => {
  const { calls, api } = recorder()
  await api.list({ kind: "CREATOR", status: "DRAFT" }, 0)
  await api.addChannel("https://www.youtube.com/@strongztv", "CREATOR")
  await api.updateChannel({ id: "c1" } as LibraryChannelState, { enabled: true, autoPublish: false, kind: "OFFICIAL" })
  assert.equal(calls[0]?.path, "/admin/videos?page=0&size=30&status=DRAFT&kind=CREATOR")
  assert.deepEqual(JSON.parse(String(calls[1]?.init?.body)), {
    url: "https://www.youtube.com/@strongztv",
    kind: "CREATOR",
  })
  assert.equal(calls[2]?.path, "/admin/video-channels/c1")
  assert.deepEqual(JSON.parse(String(calls[2]?.init?.body)), { enabled: true, autoPublish: false, kind: "OFFICIAL" })
})

test("an edit carries the version it was made on and leaves the title reading alone", async () => {
  const { calls, api } = recorder()
  await api.update(video, { category: "GUIDE" })
  await api.update(video, { automatic: true })
  assert.equal(calls[0]?.path, `/admin/videos/${video.id}`)
  assert.equal(calls[0]?.init?.method, "PUT")
  assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), {
    expectedVersion: 7,
    automatic: false,
    category: "GUIDE",
  })
  assert.deepEqual(JSON.parse(String(calls[1]?.init?.body)), { expectedVersion: 7, automatic: true })
})

test("a spent YouTube quota reads in the editors' words", () => {
  assert.equal(
    readingError("Today's share of the YouTube Data API is spent."),
    "Hết lượt YouTube API của hôm nay, sẽ đọc tiếp vào ngày mai.",
  )
  assert.equal(readingError("YouTube answered 500."), "Lần đọc trước dừng: YouTube answered 500.")
})
