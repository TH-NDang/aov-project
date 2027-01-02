import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"
import { act } from "react"
import type { ChannelSuggestion, FeedPost } from "@aov/community-contracts"
import type { Feedback } from "../src/features/community/api/feedback-api"
import { answerMediaQueries, button, click, QuietResizeObserver, render, type, waitFor, withDom } from "./fixtures/dom"
import { fakeBackend, json, page, type ApiRequest, type Handler } from "./fixtures/network"
import { sessionRoutes, signIn } from "./fixtures/session"

const TEAM = "0b0c3a52-6d1e-4a4b-9f43-6a3c2f2b1a01"
const VIDEO = "dQw4w9WgXcQ"
const ALL = ["tournament:read", "tournament:write", "tournament:publish"]

type Row = FeedPost & { settled?: boolean }
const post = (id: string, title: string, more: Partial<FeedPost["post"]> = {}): Row => ({
  post: {
    id,
    version: 1,
    pageId: null,
    authorName: "Lan Anh",
    asPage: false,
    body: "",
    status: "PUBLISHED",
    createdAt: "2026-12-12T08:00:00Z",
    own: false,
    likes: 0,
    liked: false,
    comments: 0,
    kind: "TEXT",
    title,
    subjects: [],
    ...more,
  },
  page: null,
})
const message = (id: string, authorName: string, text: string) => ({
  message: {
    id,
    source: "SITE",
    authorName,
    authorAvatarUrl: null,
    authorId: null,
    authorProfileKey: null,
    badges: [],
    text,
    at: "2026-12-04T05:00:00Z",
    paid: null,
  },
  hiddenAt: null as string | null,
  authorMutedUntil: null as string | null,
})

let claims: object[], reports: object[], feedback: Feedback[], posts: Row[], members: object[]
let channels: ChannelSuggestion[]
let rooms: object[], messages: ReturnType<typeof message>[]
let capabilities: string[]
const suggested = (more: Partial<ChannelSuggestion>): ChannelSuggestion => ({
  id: "s1",
  pageId: "p1",
  pageCode: "box-gaming",
  pageKind: "TEAM",
  name: "Box Gaming",
  person: null,
  country: null,
  url: "https://www.youtube.com/@boxmoi",
  channelKey: "HANDLE:boxmoi",
  note: null,
  sender: "Minh",
  status: "PENDING",
  resolution: null,
  createdAt: "2026-12-09T00:00:00Z",
  ...more,
})
beforeEach(() => {
  channels = []
  claims = [
    {
      id: "c1",
      version: 3,
      pageId: "p1",
      pageName: "Box Gaming",
      name: "Quân",
      evidence: "Kênh của đội: https://www.facebook.com/boxgaming/posts/9.",
      status: "PENDING",
      createdAt: "2026-12-10T00:00:00Z",
    },
  ]
  const comment = { pageId: null, postId: "x", commentId: "y", authorName: "Huy", reportedContent: "Lời lẽ khó nghe" }
  reports = [
    { id: "r1", ...comment, reason: "Xúc phạm", createdAt: "2026-12-11T00:00:00Z" },
    { id: "r2", ...comment, reason: "Chửi bới", createdAt: "2026-12-12T00:00:00Z" },
  ]
  feedback = [
    {
      id: "f1",
      assetId: null,
      versionId: null,
      name: "Lan",
      email: "lan@example.test",
      topic: "OTHER",
      message: "Trang bị › Thánh Kiếm\nitems/thanh-kiem\n/vi/trang-bi\n\nGiá (vàng)\n2150",
      status: "OPEN",
      createdAt: "2026-12-01T00:00:00Z",
    },
  ]
  members = []
  posts = [
    post("a", "Box Gaming chốt đội hình"),
    post("b", "Cuối tuần vui vẻ"),
    post("c", "Bài cũ", { status: "HIDDEN" }),
  ]
  rooms = [{ platform: "youtube", videoId: VIDEO, title: "Chung kết", viewers: 42, messages: 2, lastAt: null }]
  messages = [message("m1", "Quân", "Chào cả nhà"), message("m2", "Huy", "Quảng cáo")]
  capabilities = ALL
  backend.requests.length = 0
})

/** One view on the first day of the period, two on the second and so on, and a like every day. */
const postFigures = (count: number) => {
  const day = (index: number) => new Date(Date.UTC(2026, 11, 28 - count + index)).toISOString().slice(0, 10)
  const days = Array.from({ length: count }, (_, index) => ({ day: day(index), views: index + 1, likes: 1 }))
  const views = (count * (count + 1)) / 2
  return { views, viewsBefore: 5, likes: count, likesBefore: 2, viewsSince: "2026-01-01", days }
}

const waiting = ({ post, settled }: Row) => post.status === "PUBLISHED" && !post.subjects?.length && !settled
const community: Handler = ({ service, method, pathname, url, body }) => {
  if (service !== "community") return
  const write = body as { subjects: string[]; settled: boolean; hidden: boolean; hours: number }
  if (pathname === "/admin/page-claims") return page(claims, { size: 100 })
  if (pathname === "/admin/community-reports") return page(reports, { size: 100 })
  if (pathname === "/admin/channel-suggestions") return page(channels, { size: 100 })
  if (pathname === "/admin/channel-suggestions/s1/channel") return json({ channel: null, listedOn: [] })
  if (pathname === "/admin/channel-suggestions/s1/decision") {
    channels = []
    return json({})
  }
  if (pathname === "/admin/page-claims/c1/decision") {
    claims = []
    return json({})
  }
  const resolved = /^\/admin\/community-reports\/(\w+)\/resolve$/.exec(pathname)?.[1]
  if (resolved) {
    reports = reports.filter((entry) => (entry as { id: string }).id !== resolved)
    return new Response(null, { status: 204 })
  }
  if (pathname === "/admin/pages/p1")
    return json({ id: "p1", content: { links: [{ label: "Facebook", url: "https://www.facebook.com/boxgaming" }] } })
  if (pathname === "/me/pages/p1/members") return json(members)
  if (pathname === "/admin/posts/counts")
    return json({
      all: posts.length,
      untagged: posts.filter(waiting).length,
      hidden: posts.filter(({ post }) => post.status === "HIDDEN").length,
    })
  if (pathname === "/admin/posts") {
    const state = url.searchParams.get("state")
    const by = url.searchParams.get("by")
    const days = Number(url.searchParams.get("days"))
    const shelf = posts.filter((row) =>
      state === "UNTAGGED" ? waiting(row) : state === "ALL" || row.post.status === "HIDDEN",
    )
    const amount = ({ post }: Row) => (by === "LIKES" ? post.likes : (post.views ?? 0)) * days
    const ranked = by ? [...shelf].sort((one, other) => amount(other) - amount(one)) : shelf
    return page(
      ranked.map((row) => ({ ...row, amount: by ? amount(row) : null })),
      { size: 20 },
    )
  }
  if (pathname === "/admin/posts/writers")
    return json([{ name: "Lan Anh", page: null, memberId: "m1", posts: 3, amount: 42 }])
  if (/^\/admin\/posts\/(\w+\/)?figures$/.test(pathname)) return json(postFigures(Number(url.searchParams.get("days"))))
  const change = /^\/admin\/posts\/(\w+)\/(subjects|visibility)$/.exec(pathname)
  if (change) {
    const row = posts.find(({ post }) => post.id === change[1])!
    const next: Row =
      change[2] === "subjects"
        ? { ...row, settled: write.settled, post: { ...row.post, subjects: write.subjects } }
        : { ...row, post: { ...row.post, status: write.hidden ? "HIDDEN" : "PUBLISHED" } }
    posts = posts.map((other) => (other === row ? next : other))
    return json(next)
  }
  if (pathname === "/admin/live-chats") return json(rooms)
  if (/^\/admin\/live-chats\/youtube\/[^/]+\/messages$/.test(pathname)) return json(messages)
  const step = /^\/admin\/live-chat-messages\/(\w+)\/(moderate|mute)$/.exec(pathname)
  if (step && method === "POST") {
    const row = messages.find((entry) => entry.message.id === step[1])!
    if (step[2] === "moderate") row.hiddenAt = write.hidden ? "2026-12-04T06:00:00Z" : null
    else row.authorMutedUntil = write.hours ? "2026-12-05T06:00:00Z" : null
    return json(step[2] === "mute" ? { until: row.authorMutedUntil } : null)
  }
  if (pathname === "/references")
    return json({ items: [{ id: TEAM, kind: "TEAM", name: "Box Gaming", shortName: "BOX", path: "/teams/box" }] })
  if (pathname === "/references/people") return json({ items: [] })
}
const wiki: Handler = ({ service, pathname }) => {
  if (service !== "wiki") return
  if (pathname === "/admin/media/contact-requests")
    return page(
      feedback.filter((entry) => entry.status === "OPEN"),
      { size: 100 },
    )
  const step = /^\/admin\/media\/contact-requests\/f1\/(resolve|reopen)$/.exec(pathname)?.[1]
  if (step) {
    feedback = [{ ...feedback[0]!, status: step === "resolve" ? "RESOLVED" : "OPEN" }]
    return json(feedback[0])
  }
  if (pathname === "/reference-catalog") return json({ settings: { entities: [] } })
  if (pathname === "/game-modes") return json({ items: [] })
  if (pathname === "/heroes") return json({ page: { items: [], page: 0, size: 100, totalElements: 0 } })
}
const backend = fakeBackend(
  (request) => sessionRoutes({ capabilities: ["media:write"], communityCapabilities: capabilities })(request),
  community,
  wiki,
)
const dom = withDom({
  url: "http://localhost/community",
  globals: () => ({ fetch: backend.fetch, ResizeObserver: QuietResizeObserver }),
})

const sent = (pattern: RegExp) =>
  backend.requests
    .filter((request: ApiRequest) => request.method !== "GET" && pattern.test(request.pathname))
    .map(({ pathname, body }) => [pathname.split("/").slice(-2).join("/"), body])
const text = (selector: string) => document.querySelector(selector)?.textContent ?? ""
const names = () => [...document.querySelectorAll("[data-queue-row]")].map((row) => row.textContent ?? "")
const row = (label: string) =>
  [...document.querySelectorAll<HTMLElement>("[data-queue-row]")].find((entry) => entry.textContent?.includes(label))
const main = () => document.querySelector<HTMLButtonElement>("[data-queue-main]")
const reason = (label: string) =>
  [...document.querySelectorAll<HTMLElement>(".inb-reason")].find((entry) => entry.textContent === label)
const key = (name: string, init: KeyboardEventInit = {}) =>
  act(async () => {
    document.body.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: name, bubbles: true, ...init }))
  })
const menuEntry = async (label: string, entry: string) => {
  await act(async () => {
    button(label)!.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
  })
  await click(
    await waitFor(() =>
      [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) => item.textContent === entry),
    ),
    entry,
  )
}

async function open(part: "inbox" | "posts" | "chat", address = "") {
  await signIn()
  const { MemoryRouter } = await import("react-router")
  const { CommunityPage } = await import("../src/features/community/community-page")
  const path = {
    inbox: "/community",
    posts: "/community/posts",
    chat: "/community/chat",
  }[part]
  await render(
    <MemoryRouter initialEntries={[path + address]}>
      <CommunityPage part={part} />
    </MemoryRouter>,
  )
}

test("requests, reports and feedback wait in one list, and the tab counts them", async () => {
  await open("inbox")
  await waitFor(() => names().length === 3)
  assert.ok(names()[0]!.includes("Quân xin làm đại diện"))
  assert.ok(names()[1]!.includes("2 người báo cáo"))
  assert.ok(names()[2]!.includes("Giá (vàng): 2150"))
  assert.equal(text('nav a[aria-current="page"]'), "Chờ trả lời3")
  await click(button("Báo cáo"), "the reports")
  await waitFor(() => names().length === 1)
})

test("a claim is granted by picking a reason, whose words the person who asked will read", async () => {
  await open("inbox")
  await waitFor(() => text(".inb-match").includes("Có trong yêu cầu"), { message: "the channel they share is marked" })
  assert.ok(main()!.disabled, "nothing is answered before a reason is picked")
  await key("Enter")
  assert.deepEqual(sent(/decision$/), [])

  await click(reason("Đúng kênh chính chủ"), "the reason")
  assert.ok(document.querySelector("textarea")!.value.includes("kênh chính chủ"))
  assert.ok(main()!.textContent!.includes("Cấp quyền"))
  await key("Enter")
  await waitFor(() => names().length === 2, { message: "it leaves the list" })
  assert.deepEqual(sent(/decision$/), [
    ["c1/decision", { version: 3, approve: true, resolution: "Đã đối chiếu với kênh chính chủ của trang." }],
  ])
  assert.ok(text(".que-detail").includes("Bình luận của Huy"), "the next one is open")
})

test("a suggested channel goes on its page with one answer", async () => {
  channels = [suggested({})]
  await open("inbox", "?kind=channel")
  await waitFor(() => reason("Đúng kênh của họ"))
  assert.ok(main()!.disabled)
  await click(reason("Đúng kênh của họ"), "the reason")
  await click(main(), "put it on the page")
  await waitFor(() => sent(/decision$/).length === 1)
  assert.deepEqual(sent(/decision$/), [
    ["s1/decision", { approve: true, resolution: "Cảm ơn bạn, kênh đã có trên trang.", replace: false }],
  ])
})

test("a nominated person gets the page whose name and address are shown", async () => {
  channels = [suggested({ pageId: null, pageCode: null, pageKind: null, person: "CREATOR", name: "Bé Mây" })]
  await open("inbox", "?kind=channel")
  await waitFor(() => reason("Đúng người, đúng kênh"))
  await click(reason("Đúng người, đúng kênh"), "the reason")
  await click(main(), "make the page")
  await waitFor(() => sent(/decision$/).length === 1)
  assert.deepEqual((sent(/decision$/)[0]![1] as { page: object }).page, {
    name: "Bé Mây",
    code: "be-may",
    country: null,
  })
})

test("a page that has an owner offers no way to grant it to somebody else", async () => {
  members = [{ id: "o", name: "Box Media", role: "OWNER", self: false }]
  await open("inbox")
  await waitFor(() => text(".inb-warning").includes("Box Media"))
  assert.ok(!reason("Đúng kênh chính chủ"))
  await click(reason("Trang đã có đại diện"), "the reason")
  assert.ok(main()!.textContent!.includes("Từ chối"))
})

test("one answer settles every report on a comment and hides it once", async () => {
  await open("inbox", "?kind=report")
  await waitFor(() => text(".inb-quote").includes("Lời lẽ khó nghe"))
  await click(reason("Xúc phạm"), "the reason")
  assert.equal(document.querySelector("textarea"), null, "Only the staff read it, so there is nothing to word")
  await click(main(), "hide")
  await waitFor(() => sent(/resolve$/).length === 2)
  assert.deepEqual(sent(/resolve$/), [
    ["r1/resolve", { resolution: "Xúc phạm", hide: true }],
    ["r2/resolve", { resolution: "Xúc phạm", hide: false }],
  ])
})

test("a reason in one's own words needs the words first", async () => {
  await open("inbox", "?kind=report")
  await waitFor(() => reason("Khác…"))
  await click(
    [...document.querySelectorAll<HTMLElement>(".inb-reason")].filter((e) => e.textContent === "Khác…")[1],
    "own",
  )
  assert.ok(main()!.disabled)
  await type(document.querySelector("textarea")!, "Đã nhắc nhở người viết")
  await click(main(), "keep it")
  await waitFor(() => sent(/resolve$/).length === 2)
  assert.deepEqual(sent(/resolve$/)[0], ["r1/resolve", { resolution: "Đã nhắc nhở người viết", hide: false }])
})

test("feedback is done in one press and comes back with Ctrl Z", async () => {
  await open("inbox", "?kind=feedback")
  await waitFor(() => text(".que-detail").includes("2150"))
  assert.equal(document.querySelector('.que-foot a[href="/items?item=thanh-kiem"]')?.textContent?.trim(), "Sửa mục này")
  assert.ok(document.querySelector('.que-foot a[href^="mailto:lan@example.test"]'))
  await key("Enter")
  await waitFor(() => names().length === 0)
  await waitFor(() => sent(/resolve$/).length === 1)
  await key("z", { ctrlKey: true })
  await waitFor(() => names().length === 1)
  assert.equal(sent(/reopen$/).length, 1)
})

test("a post takes the names of its title with one key, and one about nothing leaves the list as well", async () => {
  await open("posts")
  await waitFor(() => names()[0]?.includes("Gợi ý: Box Gaming"))
  await waitFor(() => button("Bỏ Box Gaming"), { message: "the name is already picked" })
  await key("Enter")
  await waitFor(() => names().length === 1)
  await waitFor(() => sent(/subjects$/).length === 1)
  assert.deepEqual(sent(/subjects$/)[0], ["a/subjects", { subjects: [`team:${TEAM}`], settled: true }])

  await key("x")
  await waitFor(() => names().length === 0)
  await waitFor(() => sent(/subjects$/).length === 2)
  assert.deepEqual(sent(/subjects$/)[1], ["b/subjects", { subjects: [], settled: true }])

  await key("z", { ctrlKey: true })
  await waitFor(() => names().length === 1, { message: "it waits for a subject again" })
  assert.deepEqual(sent(/subjects$/)[2], ["b/subjects", { subjects: [], settled: false }])
})

test("among all posts a change is saved at once and a hidden post keeps its place", async () => {
  posts = [post("a", "Pha xử lý", { subjects: [`team:${TEAM}`] })]
  await open("posts", "?shelf=ALL")
  await click(await waitFor(() => row("Pha xử lý")), "the post")
  await click(await waitFor(() => button("Bỏ Box Gaming")), "the ×")
  await waitFor(() => !button("Bỏ Box Gaming"))
  await waitFor(() => sent(/subjects$/).length === 1)
  await click(document.querySelector("[data-queue-skip]"), "hide")
  await waitFor(() => main()?.textContent?.includes("Hiện lại"))
  assert.ok(names()[1]!.includes("Đã ẩn"))
})

test("the posts that read as about something are tagged together", async () => {
  await open("posts")
  await waitFor(() => names()[0]?.includes("Gợi ý"))
  await click(document.querySelector(".que-all [role=checkbox]"), "all")
  await click(await waitFor(() => button("Gắn theo gợi ý 1")), "tag them")
  await waitFor(() => names().length === 1)
  assert.deepEqual(
    sent(/subjects$/).map(([path]) => path),
    ["a/subjects"],
  )
})

test("a reader who may only look sees posts without ways to change them", async () => {
  capabilities = ["tournament:read"]
  posts = [post("a", "Pha xử lý", { subjects: [`team:${TEAM}`] })]
  await open("posts", "?shelf=ALL")
  await click(await waitFor(() => row("Pha xử lý")), "the post")
  await waitFor(() => text(".sbt").includes("Box Gaming"))
  assert.ok(!button("Bỏ Box Gaming"))
  assert.ok(!button("Thêm"))
  assert.ok(document.querySelector<HTMLButtonElement>("[data-queue-skip]")!.disabled)
})

test("the first chat room is open, the newest message on top, and a message is hidden at a press", async () => {
  await open("chat")
  const list = await waitFor(() => document.querySelector(".cht-messages"))
  assert.deepEqual(
    [...list.querySelectorAll("b")].map((name) => name.textContent),
    ["Huy", "Quân"],
  )
  await click(button("Ẩn tin", list), "hide")
  await waitFor(() => button("Hiện lại tin"))
  assert.deepEqual(sent(/moderate$/), [["m2/moderate", { hidden: true }]])
})

test("a writer is stopped for the time picked and can be let back", async () => {
  await open("chat")
  await waitFor(() => button("Khóa chat của Huy"))
  await menuEntry("Khóa chat của Huy", "1 ngày")
  await click(await waitFor(() => button("Bỏ khóa chat của Huy")), "let back")
  await waitFor(() => button("Khóa chat của Huy"))
  assert.deepEqual(
    sent(/mute$/).map(([, body]) => body),
    [
      { hours: 24, reason: null },
      { hours: 0, reason: null },
    ],
  )
})

test("a pasted link opens the room of another video", async () => {
  rooms = []
  await open("chat")
  await waitFor(() => text(".que-list-pane").includes("Chưa có phòng nào"))
  const field = document.querySelector<HTMLInputElement>('input[aria-label="Link hoặc mã video YouTube"]')!
  await type(field, `https://www.youtube.com/live/${VIDEO}?si=share`)
  await act(async () => field.form!.requestSubmit())
  await waitFor(() => row(VIDEO))
  await waitFor(() => backend.requests.some(({ pathname }) => pathname.endsWith(`/${VIDEO}/messages`)))
})

test("without the right to publish the chat says so and asks for no room", async () => {
  capabilities = ["tournament:read"]
  await open("chat")
  await waitFor(() => document.body.textContent!.includes("Bạn cần quyền duyệt nội dung"))
  assert.ok(!backend.requests.some(({ pathname }) => pathname === "/admin/live-chats"))
})

test("with nothing left to tag the posts open on the views and likes of all of them", async () => {
  posts = [post("a", "Pha xử lý", { subjects: [`team:${TEAM}`] })]
  await open("posts")
  await waitFor(() => names().length === 2)
  assert.deepEqual(names()[0], "Tổng quan")
  assert.equal(document.querySelectorAll(".que-list .que-tick").length, 1, "the overview is no post to tick")
  await waitFor(() => text(".pfg-measures") === "Lượt xem28Lượt thích7")
  assert.ok(text(".pfg").includes("7 ngày trước đó5"))
  assert.ok(text(".dyb-told").includes("Hôm nay 7 lượt"), "today was the busiest day")
  assert.equal(document.querySelectorAll(".dyb-bar").length, 7)
  await waitFor(() => text(".que-detail").includes("Người đăng được xem nhiều"))

  await click(document.querySelector('.pfg-measure[aria-pressed="false"]'), "the likes")
  assert.ok(text(".pfg").includes("7 ngày trước đó2"))
  await waitFor(() => text(".que-detail").includes("Người đăng được thích nhiều"))
  assert.ok(
    backend.requests.some(({ url }) => url.pathname.endsWith("/writers") && url.searchParams.get("by") === "LIKES"),
  )
})

test("all posts are ranked by views or likes, and the one that is open shows the same", async () => {
  posts = [
    post("a", "Pha xử lý", { views: 900, likes: 3, reactions: { LIKE: 2, LOVE: 1 }, comments: 4 }),
    post("b", "Cuối tuần vui vẻ", { views: 12, likes: 8 }),
  ]
  await open("posts", "?shelf=ALL&days=30")
  await waitFor(() => names().length === 3)
  await click(button("Xem nhiều"), "by views")
  await waitFor(() => names()[1]?.includes("Pha xử lý") && names()[1]!.endsWith("27,000"))
  await click(button("Thích nhiều"), "by likes")
  await waitFor(() => names()[1]?.includes("Cuối tuần vui vẻ") && names()[1]!.endsWith("240"))
  await click(row("Pha xử lý"), "the post")
  await waitFor(() => text(".que-detail").includes("Từ trước đến nay3👍 2❤️ 1"))
  assert.equal(text('.pfg-measure[aria-pressed="true"]'), "Lượt thích30")
  await key("x")
  await waitFor(() => names()[2]?.includes("Đã ẩn"))
  assert.ok(names()[2]!.endsWith("90"), "its likes stay on its line")
  assert.deepEqual(sent(/visibility$/), [["a/visibility", { hidden: true }]])
})

test("on a phone the list and the open entry take turns", async () => {
  answerMediaQueries(dom.window as never, (query) => query.includes("max-width"))
  await open("inbox")
  await click(await waitFor(() => row("Quân xin làm đại diện")), "the claim")
  await waitFor(() => document.querySelector(".cmp[data-open]"))
  assert.ok(text(".que-back").includes("1/3"))
  await click(button("Chờ trả lời"), "back")
  await waitFor(() => !document.querySelector(".cmp[data-open]"))
})

test("on a phone the views and likes of all posts are read before the list, not opened from it", async () => {
  answerMediaQueries(dom.window as never, (query) => query.includes("max-width"))
  posts = [post("a", "Pha xử lý", { views: 900 })]
  await open("posts", "?shelf=ALL")
  await waitFor(() => names().length === 1)
  await waitFor(() => text(".psp-front").includes("Lượt xem28"))
  await click(row("Pha xử lý"), "the post")
  await waitFor(() => text(".que-detail").includes("Từ trước đến nay900"))
  assert.ok(text(".que-back").includes("1/1"))
})
