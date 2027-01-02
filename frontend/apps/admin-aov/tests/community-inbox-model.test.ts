import assert from "node:assert/strict"
import { test } from "node:test"
import type { ChannelSuggestion, CommunityReport, PageClaim } from "@aov/community-contracts"
import type { Feedback } from "../src/features/community/api/feedback-api"
import { editorOf, readFeedback } from "../src/features/community/inbox/feedback-text"
import {
  entryLines,
  inboxEntries,
  inboxError,
  namesChannel,
  reportedName,
  reportedPath,
} from "../src/features/community/inbox/inbox-model"

const claim = (id: string, createdAt: string) =>
  ({ id, version: 0, pageId: "p", pageName: "Box Gaming", name: "Quân", evidence: "", createdAt }) as PageClaim
const suggestion = (id: string, createdAt: string, more: Partial<ChannelSuggestion> = {}) =>
  ({
    id,
    pageId: "p",
    pageKind: "PLAYER",
    name: "Kawhi",
    person: null,
    url: "https://www.youtube.com/@KawhiTV",
    channelKey: "HANDLE:kawhitv",
    createdAt,
    ...more,
  }) as ChannelSuggestion
const report = (id: string, createdAt: string, more: Partial<CommunityReport> = {}): CommunityReport => ({
  id,
  pageId: null,
  reason: `Reason ${id}`,
  reportedContent: "",
  createdAt,
  ...more,
})
const feedback = (message: string, more: Partial<Feedback> = {}): Feedback => ({
  id: "f",
  assetId: null,
  versionId: null,
  name: "Lan",
  email: "lan@example.test",
  topic: "OTHER",
  message,
  status: "OPEN",
  createdAt: "2026-12-01T00:00:00Z",
  ...more,
})
const SUGGESTION =
  "Aoi › Chiêu 2\naoi/skill2\nRevision r-1\n/vi/tuong/aoi\nPatch p-1\n\nHồi chiêu\n9 giây\n\nMô tả\nĐoạn một.\n\nĐoạn hai.\n\nGhi chú\nĐã đổi ở bản mới."

test("people held up by an answer come first, each the longest wait on top, then feedback", () => {
  const entries = inboxEntries(
    [claim("late", "2026-12-20T00:00:00Z"), claim("early", "2026-12-10T00:00:00Z")],
    [],
    [report("middle", "2026-12-15T00:00:00Z", { postId: "x" })],
    [feedback("…")],
  )
  assert.deepEqual(
    entries.map((entry) => entry.key),
    ["claim:early", "post:x", "claim:late", "feedback:f"],
  )
})

test("reports on one comment are one entry; those on its post and on a page stay apart", () => {
  const entries = inboxEntries(
    [],
    [],
    [
      report("b", "2026-12-02T00:00:00Z", { postId: "x", commentId: "c" }),
      report("a", "2026-12-01T00:00:00Z", { postId: "x", commentId: "c" }),
      report("d", "2026-12-03T00:00:00Z", { postId: "x" }),
      report("e", "2026-12-04T00:00:00Z", { pageId: "p", pageName: "Box Gaming" }),
      report("f", "2026-12-05T00:00:00Z", { pageId: "p", pageName: "Box Gaming" }),
    ],
    [],
  )
  assert.deepEqual(
    entries.map((entry) => entry.kind === "report" && entry.reports.map(({ id }) => id)),
    [["a", "b"], ["d"], ["e"], ["f"]],
  )
  assert.equal(entryLines(entries[0]!).line, "2 người báo cáo")
  assert.equal(entryLines(entries[1]!).line, "Reason d")
})

test("a report is named after what it is about", () => {
  const about = (more: Partial<CommunityReport>) => reportedName(report("a", "", more))
  assert.equal(about({ postId: "x", commentId: "c", authorName: "Huy" }), "Bình luận của Huy")
  assert.equal(about({ postId: "x", authorName: "Huy" }), "Bài của Huy")
  assert.equal(about({ collectionId: "k", authorName: "Huy" }), "Bộ sưu tập của Huy")
  assert.equal(about({ pageId: "p", pageName: "Box Gaming" }), "Box Gaming")
})

test("reports on one collection are one entry, which opens on Stream", () => {
  const entries = inboxEntries(
    [],
    [],
    [
      report("a", "2026-12-01T00:00:00Z", { collectionId: "k" }),
      report("b", "2026-12-02T00:00:00Z", { collectionId: "k" }),
      report("c", "2026-12-03T00:00:00Z", { collectionId: "m" }),
    ],
    [],
  )
  assert.deepEqual(
    entries.map(({ key }) => key),
    ["collection:k", "collection:m"],
  )
  assert.equal(reportedPath(report("a", "", { collectionId: "k" })), "/collections/k")
  assert.equal(reportedPath(report("a", "", { postId: "x", commentId: "c" })), "/posts/x")
  assert.equal(reportedPath(report("a", "", { pageId: "p" })), null)
})

test("a suggestion of the Wiki's form reads as its changes, paragraphs kept together", () => {
  assert.deepEqual(readFeedback(SUGGESTION), {
    target: "Aoi › Chiêu 2",
    identity: "aoi/skill2",
    path: "/vi/tuong/aoi",
    changes: [
      { label: "Hồi chiêu", text: "9 giây" },
      { label: "Mô tả", text: "Đoạn một.\n\nĐoạn hai." },
      { label: "Ghi chú", text: "Đã đổi ở bản mới." },
    ],
  })
})

test("feedback on a page as a whole keeps its words in one piece", () => {
  const words = readFeedback("Góp ý trang này\n/vi/meta-tuong\n\nThêm lọc\ntheo đường.\n\nCảm ơn.")
  assert.deepEqual(words, {
    target: "",
    path: "/vi/meta-tuong",
    changes: [{ text: "Thêm lọc\ntheo đường.\n\nCảm ơn." }],
  })
  assert.equal(
    entryLines({ kind: "feedback", key: "f", at: "", feedback: feedback("Page feedback\n/en/heroes\n\nNice.") }).name,
    "Trang /en/heroes",
  )
})

test("a letter written by hand is shown as it is, under the name of its writer", () => {
  const letter = "Ảnh này của mình.\n\nNhờ ghi tên tác giả."
  assert.deepEqual(readFeedback(letter), { target: "", changes: [{ text: letter }] })
  assert.equal(
    entryLines({ kind: "feedback", key: "f", at: "", feedback: feedback(letter, { topic: "RIGHTS" }) }).name,
    "Thư của Lan",
  )
})

test("a suggestion opens where its entry is edited", () => {
  const heroOf = (code: string) => (code === "aoi" ? { id: "hero-1" } : undefined)
  const place = (identity?: string) => editorOf({ target: "x", identity, changes: [] }, heroOf)
  assert.equal(place("aoi/skill2"), "/hero/hero-1")
  assert.equal(place("items/1101"), "/items?item=1101")
  assert.equal(place("terms/t-1"), "/terminology?term=t-1")
  assert.equal(place("gone"), undefined)
  assert.equal(place(), undefined)
})

test("a channel of the page is found in a claim by any address under it", () => {
  const named = ["https://m.facebook.com/BoxGaming/posts/12?ref=share"]
  assert.ok(namesChannel(named, "https://www.facebook.com/boxgaming/"))
  assert.ok(!namesChannel(named, "https://www.facebook.com/box"), "Only a whole name counts")
  assert.ok(!namesChannel([], "https://www.facebook.com/boxgaming"))
})

test("a refused answer says what happened to the entry", () => {
  assert.match(inboxError({ code: "PAGE_CONFLICT" }), /người khác xử lý/)
  assert.match(inboxError({ code: "PAGE_NOT_FOUND" }), /không còn/)
})

test("everyone who suggests one channel for one page is answered together", () => {
  const entries = inboxEntries(
    [],
    [
      suggestion("second", "2027-01-02T00:00:00Z"),
      suggestion("first", "2027-01-01T00:00:00Z"),
      suggestion("other page", "2027-01-03T00:00:00Z", { pageId: "q" }),
    ],
    [],
    [],
  )

  assert.deepEqual(
    entries.map((entry) => entry.kind === "channel" && entry.suggestions.map(({ id }) => id)),
    [["first", "second"], ["other page"]],
  )
  assert.deepEqual(entryLines(entries[0]!), { name: "KAWHI", line: "@KawhiTV · 2 người gửi" })
})

test("a nominated person is told apart from a page", () => {
  const nominee = suggestion("n", "2027-01-01T00:00:00Z", {
    pageId: null,
    pageKind: null,
    person: "CREATOR",
    name: "Bé Mây",
  })

  assert.deepEqual(entryLines({ kind: "channel", key: "c", at: "", suggestions: [nominee] }), {
    name: "Bé Mây",
    line: "Đề cử · @KawhiTV",
  })
})
