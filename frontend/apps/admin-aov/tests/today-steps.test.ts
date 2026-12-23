import assert from "node:assert/strict"
import { test } from "node:test"
import type { PatchNotePost } from "../src/features/patch-watch/patch-watch-api"
import type { PatchSource } from "../src/lib/api/publishing-api"
import { recordPosts } from "../src/features/today/post-steps"
import { writeEach } from "../src/components/work-queue/write-each"

const post = (id: string) =>
  ({ id, url: `https://example.test/${id}`, region: "VN", channel: "OFFICIAL", version: 0 }) as PatchNotePost

/** The two services a post is recorded in, holding what was written. */
function services(sources: PatchSource[] = []) {
  const states = new Map<string, string>()
  const saved = { sources, writes: 0 }
  return {
    states,
    saved,
    api: {
      watch: {
        changeState: async (entry: PatchNotePost, state: PatchNotePost["state"]) => {
          states.set(entry.id, state)
          return { ...entry, state, version: entry.version + 1 }
        },
      },
      patches: {
        patchSources: async () => saved.sources,
        savePatchSources: async (_variant: string, next: PatchSource[]) => {
          saved.writes++
          return (saved.sources = next)
        },
      },
    },
  }
}

const urls = (sources: readonly PatchSource[]) => sources.map((source) => source.url)
const other: PatchSource = { url: "https://example.test/other", label: "Khác", locale: null }

test("recording posts adds them to the patch once and marks them handled", async () => {
  const { api, saved, states } = services([{ ...other, url: post("a").url }])
  await recordPosts("patch", [post("a"), post("b")], api)
  assert.deepEqual(urls(saved.sources), [post("a").url, post("b").url])
  assert.deepEqual(
    [...states],
    [
      ["a", "DONE"],
      ["b", "DONE"],
    ],
  )
})

test("taking it back removes only the sources it added and returns the posts", async () => {
  const { api, saved, states } = services()
  const written = await recordPosts("patch", [post("a")], api)
  saved.sources = [...saved.sources, other]
  await written.undo?.()
  assert.deepEqual(urls(saved.sources), [other.url], "A source added since then stays")
  assert.equal(states.get("a"), "NEW")
})

test("a patch with no room left keeps its sources and the posts stay new", async () => {
  const full = Array.from({ length: 20 }, (_, index) => ({ ...other, url: `https://example.test/${index}` }))
  const { api, saved, states } = services(full)
  await assert.rejects(recordPosts("patch", [post("a")], api), /chỉ giữ 20 nguồn/)
  assert.equal(saved.writes, 0)
  assert.equal(states.size, 0)
})

test("an entry that fails does not stop the others, and undo goes back in reverse", async () => {
  const undone: number[] = []
  const written = await writeEach([1, 2, 3], async (entry) => {
    if (entry === 2) throw new Error("taken")
    return async () => undone.push(entry)
  })
  assert.equal(written.failed?.count, 1)
  await written.undo?.()
  assert.deepEqual(undone, [3, 1])
})

test("a step that wrote nothing fails as a whole", async () => {
  await assert.rejects(
    writeEach([1], () => Promise.reject(new Error("offline"))),
    /offline/,
  )
})
