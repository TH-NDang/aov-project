import assert from "node:assert/strict"
import { test } from "node:test"
import { MemoryRouter } from "react-router"
import type { FeedPost } from "@aov/community-contracts"
import { answerConfirm, button, click, render, waitFor, withDom } from "./fixtures/dom"
import { fakeBackend, json, page, type ApiRequest, type Handler } from "./fixtures/network"
import { sessionRoutes, signIn } from "./fixtures/session"

const BOX = "0b0c3a52-6d1e-4a4b-9f43-6a3c2f2b1a01"
const FW = "0b0c3a52-6d1e-4a4b-9f43-6a3c2f2b1a02"
const box = `team:${BOX}`

const post = (id: string, body: string, subjects: string[], status: FeedPost["post"]["status"] = "PUBLISHED") => ({
  post: {
    id,
    version: 1,
    pageId: null,
    authorName: "Lan Anh",
    asPage: false,
    body,
    status,
    createdAt: "2026-12-12T08:00:00Z",
    own: false,
    likes: 0,
    liked: false,
    comments: 0,
    kind: "TEXT" as const,
    title: null,
    subjects,
  },
  page: null,
})

let posts: FeedPost[] = []
let capabilities = ["tournament:read", "tournament:write", "tournament:publish"]

const names: Handler = ({ service, pathname }) => {
  if (service === "community" && pathname === "/references")
    return json({
      items: [
        { id: BOX, kind: "TEAM", name: "Box Gaming", shortName: "BOX", path: "/teams/box" },
        { id: FW, kind: "TEAM", name: "Flash Wolves", shortName: "FW", path: "/teams/fw" },
      ],
    })
  if (service === "community" && pathname === "/references/people") return json({ items: [] })
  if (service === "wiki" && pathname === "/reference-catalog") return json({ settings: { entities: [] } })
  if (service === "wiki" && pathname === "/game-modes") return json({ items: [] })
}
const desk: Handler = ({ service, method, pathname, url, body }) => {
  if (service !== "community") return
  if (pathname === "/admin/posts/counts")
    return json({
      all: posts.length,
      untagged: posts.filter((item) => !item.post.subjects?.length).length,
      hidden: posts.filter((item) => item.post.status === "HIDDEN").length,
    })
  if (pathname === "/admin/posts") {
    const state = url.searchParams.get("state")
    return page(
      posts.filter((item) =>
        state === "UNTAGGED" ? !item.post.subjects?.length : state === "HIDDEN" ? item.post.status === "HIDDEN" : true,
      ),
    )
  }
  const change = pathname.match(/^\/admin\/posts\/([^/]+)\/(subjects|visibility)$/)
  if (!change) return
  const item = posts.find((entry) => entry.post.id === change[1])!
  const next =
    change[2] === "subjects"
      ? { ...item, post: { ...item.post, subjects: (body as { subjects: string[] }).subjects } }
      : { ...item, post: { ...item.post, status: (body as { hidden: boolean }).hidden ? "HIDDEN" : "PUBLISHED" } }
  posts = posts.map((entry) => (entry.post.id === next.post.id ? (next as FeedPost) : entry))
  return method === "PUT" || method === "POST" ? json(next) : undefined
}
const backend = fakeBackend((request) => sessionRoutes({ communityCapabilities: capabilities })(request), names, desk)
withDom({ url: "http://localhost/posts", globals: () => ({ fetch: backend.fetch }) })

const sent = (pattern: RegExp) =>
  backend.requests.filter((request: ApiRequest) => request.method !== "GET" && pattern.test(request.pathname))

async function openDesk(items: FeedPost[], can = ["tournament:read", "tournament:write", "tournament:publish"]) {
  posts = items
  capabilities = can
  backend.requests.length = 0
  await signIn()
  const { PostDesk } = await import("../src/features/community/components/post-desk")
  await render(
    <MemoryRouter>
      <PostDesk />
    </MemoryRouter>,
  )
  await waitFor(() => document.querySelector('[aria-label="Danh sách bài"]'), { message: "the list shows" })
}

const row = (id: string) =>
  [...document.querySelectorAll<HTMLLIElement>('[aria-label="Danh sách bài"] > li')].find((entry) =>
    entry.textContent?.includes(id),
  )!

test("a name the post has waits under its words, and one tap tags the post with it", async () => {
  await openDesk([post("p1", "Box Gaming chốt đội hình dự AIC 2026", [])])
  assert.ok(row("Box Gaming chốt").textContent?.includes("Chưa gắn"), "an untagged post says so")

  await click(await waitFor(() => button("Gắn Box Gaming")), "the suggestion")

  await waitFor(() => button("Bỏ thẻ Box Gaming"), { message: "the tag shows with its ×" })
  assert.deepEqual(
    sent(/subjects$/).map((request) => request.body),
    [{ subjects: [box] }],
  )
  assert.ok(!button("Gắn Box Gaming"), "a name already tagged is no longer suggested")
})

test("a tag comes off with its ×", async () => {
  await openDesk([post("p2", "Pha xử lý hay", [box])])
  await click(await waitFor(() => button("Bỏ thẻ Box Gaming")), "the ×")
  await waitFor(() => !button("Bỏ thẻ Box Gaming"))
  assert.deepEqual(
    sent(/subjects$/).map((request) => request.body),
    [{ subjects: [] }],
  )
})

test("the shelves count their posts and Chưa gắn asks for the untagged ones", async () => {
  await openDesk([post("p3", "Một", [box]), post("p4", "Hai", []), post("p5", "Ba", [], "HIDDEN")])
  await waitFor(() => button("Chưa gắn")?.textContent === "Chưa gắn2", { message: "the untagged count shows" })
  await click(button("Chưa gắn"), "the untagged shelf")
  await waitFor(() => backend.requests.some((request) => request.url.searchParams.get("state") === "UNTAGGED"))
  await waitFor(() => !row("Một"), { message: "a tagged post leaves the shelf" })
})

test("hiding a post asks first, and a hidden post can be shown again", async () => {
  await openDesk([post("p6", "Bài cần ẩn", [box])])
  await click(await waitFor(() => button("Ẩn bài")), "hide")
  await answerConfirm("Ẩn bài")
  await waitFor(() => button("Hiện lại bài"), { message: "the post reads as hidden" })
  assert.deepEqual(
    sent(/visibility$/).map((request) => request.body),
    [{ hidden: true }],
  )
  assert.ok(row("Bài cần ẩn").textContent?.includes("Đã ẩn"))
})

test("a reader who may only read sees the tags without ways to change them", async () => {
  await openDesk([post("p7", "Box Gaming thắng", [box])], ["tournament:read"])
  await waitFor(() => row("Box Gaming thắng").textContent?.includes("Box Gaming"))
  await waitFor(() => !document.body.textContent?.includes("Đang tải…"))
  assert.ok(!button("Bỏ thẻ Box Gaming"), "no ×")
  assert.ok(!button("Ẩn bài"), "no hide")
  assert.ok(!button("Gắn"), "no way to add a tag")
})
