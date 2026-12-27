import assert from "node:assert/strict"
import { test } from "node:test"
import { localeText } from "@aov/ui/lib/locale-text"
import { competitionMatches } from "../src/lib/match-model.ts"
import {
  channelsMeta,
  competitionMeta,
  homeMeta,
  matchMeta,
  playerMeta,
  postMeta,
  profileKindWords,
  profileMeta,
  teamMeta,
  teamsMeta,
} from "../src/lib/seo/page-meta.ts"
import { parseStreamUrl, streamBasePath } from "../src/lib/seo/site-url.ts"
import { STREAM_SITE_NAME } from "../src/lib/stream-head.ts"
import {
  buildStaticPages,
  renderSitemap,
  renderStaticPage,
  repeatedMeta,
  type StreamStaticPage,
} from "../src/lib/seo/static-pages.ts"
import { competition, winnerOf } from "./fixtures/competition.ts"
import { page, streamCatalog } from "./fixtures/stream-catalog.ts"

const SITE = "https://athahub.com/stream"
const vi = localeText("vi-VN")
const en = localeText("en-US")

const TEMPLATE = `<!doctype html>
<html lang="vi">
  <head>
    <title data-static-head>AOV Stream</title>
    <!-- seo:head -->
    <meta data-static-head name="description" content="x" />
    <meta data-static-head name="robots" content="noindex" />
    <!-- /seo:head -->
  </head>
  <body>
    <div id="root"><!-- seo:body --></div>
  </body>
</html>`

const NOW = Date.parse("2026-12-01T12:00:00Z")
const build = () => buildStaticPages(streamCatalog(), { basePath: "/stream/", now: NOW })
const byPath = (pages: StreamStaticPage[], path: string) => {
  const found = pages.find((candidate) => candidate.meta.path === path)
  assert.ok(found, `${path} has a page`)
  return found
}

test("Stream's address is an http(s) origin with the path it is served under, without a closing slash", () => {
  assert.equal(parseStreamUrl("https://athahub.com/stream/"), SITE)
  assert.equal(parseStreamUrl(" https://athahub.com/stream "), SITE)
  assert.equal(parseStreamUrl("https://athahub.com"), "https://athahub.com")
  for (const wrong of ["", undefined, "athahub.com", "ftp://athahub.com/stream", "https://athahub.com/stream?x=1"])
    assert.equal(parseStreamUrl(wrong), null, String(wrong))
  assert.equal(streamBasePath(SITE), "/stream/")
  assert.equal(streamBasePath("https://athahub.com"), "/")
})

test("every list, competition, match, team, player, person, published page and post gets one page", () => {
  const paths = build()
    .filter((page) => !page.address)
    .map((page) => page.meta.path)
    .sort()
  assert.deepEqual(paths, [
    "/",
    "/channels",
    "/competitions",
    "/competitions/c1",
    "/competitions/c1/matches/F",
    "/competitions/c2",
    "/competitions/c2/matches/F",
    "/credits",
    "/live",
    "/official",
    "/pages/apl",
    "/pages/garena",
    "/pages/host",
    "/pages/lai",
    "/pages/team-b",
    "/people/s1",
    "/players/p1",
    "/posts/post-1",
    "/posts/post-2",
    "/posts/post-3",
    "/team-map",
    "/teams",
    "/teams/a",
    "/teams/c",
  ])
})

test("a team, player or person with a published page is linked at that page, which is the only one written", () => {
  const pages = build()
  // Players and staff stand on the list of teams, as in the app; the lists of their own are gone.
  const teams = byPath(pages, "/teams").body
  assert.ok(teams.includes('<a href="/stream/pages/team-b">Đội B</a>'))
  assert.ok(teams.includes('<a href="/stream/teams/a">Đội A</a>'))
  assert.ok(teams.includes('<a href="/stream/pages/lai">LAI</a>'))
  assert.ok(teams.includes('<a href="/stream/pages/host">MC Hai</a>'))
  assert.ok(teams.includes('<a href="/stream/people/s1">Caster Một</a>'))
  assert.ok(!pages.some((page) => page.meta.path === "/pages/hidden"), "an unpublished page has none")
})

test("the channels list holds the organizations' pages, and every page links the two lists", () => {
  const pages = build()
  const channels = byPath(pages, "/channels")
  assert.ok(channels.body.includes('<a href="/stream/pages/garena">Garena</a>'))
  assert.ok(!channels.body.includes('<a href="/stream/pages/lai">'), "a player is listed with the teams")
  for (const list of ["/stream/teams", "/stream/channels"])
    assert.ok(byPath(pages, "/teams/a").body.includes(`<a href="${list}">`), list)
  assert.deepEqual(
    byPath(pages, "/players/p1").meta.breadcrumbs?.map((crumb) => crumb.path),
    ["/", "/teams", "/players/p1"],
  )
  assert.deepEqual(
    byPath(pages, "/pages/garena").meta.breadcrumbs?.map((crumb) => crumb.path),
    ["/", "/channels", "/pages/garena"],
  )
})

test("the team map names the teams of each country, the most influential first", () => {
  const catalog = streamCatalog()
  for (const { content } of catalog.competitions) {
    content.tournament.competitionType = "LEAGUE"
    for (const [id, team] of Object.entries(content.teams)) team.country = id === "c" ? "TH" : "VN"
  }
  const { body } = byPath(buildStaticPages(catalog, { basePath: "/stream/", now: NOW }), "/team-map")
  const vietnam = body.slice(body.indexOf("<h2>Việt Nam</h2>"))
  assert.ok(vietnam.indexOf(">Đội A</a>") > 0)
  assert.ok(vietnam.indexOf(">Đội A</a>") < vietnam.indexOf(">Đội B</a>"), "the champion comes before the runner-up")
})

test("a competition's page tells its dates, champion, circuit, organizer and teams, with links under the base path", () => {
  const { meta, body, lastmod } = byPath(build(), "/competitions/c1")
  assert.equal(meta.title, `AWC 2026 — ${STREAM_SITE_NAME}`)
  assert.equal(lastmod, "2026-11-11T08:00:00Z")
  assert.ok(body.startsWith("<div data-prerendered>"))
  assert.ok(body.includes("<h1>AWC 2026</h1>"))
  assert.ok(body.includes("01/11/2026 – 10/11/2026"))
  assert.ok(body.includes('Vô địch: <a href="/stream/teams/a">Đội A</a>'))
  assert.ok(body.includes('<a href="/stream/pages/apl">APL</a>'))
  assert.ok(body.includes('<a href="/stream/pages/garena">Garena</a>'))
  assert.ok(body.includes('<a href="/stream/pages/team-b">Đội B</a>'))
  assert.deepEqual(
    meta.breadcrumbs?.map((crumb) => crumb.path),
    ["/", "/competitions", "/pages/apl", "/competitions/c1"],
  )
  assert.equal(meta.about?.["@type"], "SportsEvent")
  assert.equal(meta.about?.startDate, "2026-11-01")
  assert.deepEqual(meta.about?.competitor, [
    { "@type": "SportsTeam", name: "Đội A" },
    { "@type": "SportsTeam", name: "Đội B" },
  ])
})

test("a team and a player are named as their newest season names them, and their page changes with it", () => {
  const pages = build()
  const team = byPath(pages, "/teams/a")
  assert.equal(team.meta.title, `Đội A — Đội tuyển · ${STREAM_SITE_NAME}`)
  assert.equal(team.lastmod, "2026-11-11T08:00:00Z")
  assert.ok(team.body.includes('<a href="/stream/competitions/c1">AWC 2026</a> (hạng 1)'))
  assert.ok(team.body.includes('<a href="/stream/competitions/c2">Giải mùa xuân</a>'))
  assert.ok(team.body.includes("Thành tích: 2 lần vô địch"), "a won both finals")
  const player = byPath(pages, "/players/p1")
  assert.equal(player.meta.title, `BEO — Tuyển thủ · ${STREAM_SITE_NAME}`)
  assert.deepEqual(player.meta.about, {
    "@type": "Person",
    name: "BEO",
    memberOf: { "@type": "SportsTeam", name: "Đội A" },
  })
  assert.ok(player.body.includes("Vị trí: Đường giữa"))
  assert.ok(player.body.includes('— <a href="/stream/teams/c">Đội C</a>'))
  assert.deepEqual(player.meta.image, { url: "/media/beo.jpg" }, "a photo is a square beside the words")
})

test("a published page keeps its text without reference marks, and its own channels describe who it is", () => {
  const pages = build()
  const organization = byPath(pages, "/pages/garena")
  assert.ok(organization.body.includes("<p>Nhà phát hành Đội B và $&amp; $1.</p><p>Đoạn hai.</p>"))
  assert.ok(organization.body.includes('<a href="/stream/competitions/c1">AWC 2026</a>'))
  const host = byPath(pages, "/pages/host")
  assert.equal(
    host.meta.description,
    "MC Hai (MC) trên AOV Stream: thông tin, thành tích và các giải Liên Quân Mobile.",
  )
  assert.deepEqual(host.meta.about, {
    "@type": "Person",
    name: "MC Hai",
    jobTitle: "MC",
    sameAs: ["https://youtube.com/@mchai"],
  })
  const team = byPath(pages, "/pages/team-b")
  assert.equal(team.meta.title, `Đội B — Đội tuyển · ${STREAM_SITE_NAME}`)
  assert.equal(team.lastmod, "2026-12-05T00:00:00Z")
  assert.ok(team.body.includes('<a href="/stream/competitions/c1">AWC 2026</a> (hạng 2)'))
  assert.equal(byPath(pages, "/pages/apl").meta.description, "Giải chuyên nghiệp.")
})

test("the app and the static page describe a page alike, and the app can say it in English", () => {
  const catalog = streamCatalog()
  const pages = build()
  const [finals] = catalog.competitions
  assert.deepEqual(competitionMeta(finals!, vi), byPath(pages, "/competitions/c1").meta)
  assert.deepEqual(teamMeta("a", finals!.content.teams.a!, vi), byPath(pages, "/teams/a").meta)
  assert.deepEqual(
    playerMeta("p1", finals!.content.players.p1!, finals!.content.teams.a!, vi),
    byPath(pages, "/players/p1").meta,
  )
  const host = catalog.pages.find((profile) => profile.code === "host")!
  assert.deepEqual(profileMeta(host, profileKindWords(host), vi), byPath(pages, "/pages/host").meta)
  assert.deepEqual(homeMeta(vi), byPath(pages, "/").meta)
  assert.deepEqual(teamsMeta(vi), byPath(pages, "/teams").meta)
  assert.deepEqual(channelsMeta(vi), byPath(pages, "/channels").meta)

  assert.equal(teamMeta("a", finals!.content.teams.a!, en).title, `Đội A — Team · ${STREAM_SITE_NAME}`)
  assert.equal(teamsMeta(en).description, "The Arena of Valor teams that play now: rosters, coaches and next matches.")
  assert.equal(teamMeta("x", null, vi).description, undefined)
})

test("a static page puts its tags between the head markers and its body into the root", () => {
  const html = renderStaticPage(TEMPLATE, byPath(build(), "/teams/a"), SITE)
  assert.ok(html.includes("<title data-static-head>Đội A — Đội tuyển · AOV Stream</title>"))
  assert.ok(html.includes('<link data-static-head rel="canonical" href="https://athahub.com/stream/teams/a" />'))
  assert.ok(html.includes('<meta data-static-head property="og:url" content="https://athahub.com/stream/teams/a" />'))
  assert.ok(html.includes('<script data-static-head type="application/ld+json">'))
  assert.ok(!html.includes('content="noindex"'), "the shell's noindex goes")
  assert.ok(html.includes('<div id="root"><div data-prerendered>'))
  assert.equal(html.match(/<title/g)?.length, 1)
  assert.throws(() => renderStaticPage(TEMPLATE.replace("<!-- seo:body -->", ""), byPath(build(), "/"), SITE))
})

test("names from the API are written as text, never as markup", () => {
  const catalog = streamCatalog()
  const [finals] = catalog.competitions
  finals!.content.tournament.name = `<img src=x onerror=alert(1)> & "q" $&`
  const pages = buildStaticPages(catalog, { basePath: "/stream/" })
  const html = renderStaticPage(TEMPLATE, byPath(pages, "/competitions/c1"), SITE)
  assert.ok(!html.includes("<img src=x"))
  assert.ok(html.includes("<h1>&lt;img src=x onerror=alert(1)&gt; &amp; &quot;q&quot; $&amp;</h1>"))
  assert.ok(html.includes("<title data-static-head>&lt;img src=x onerror=alert(1)&gt; &amp; &quot;q&quot; $&amp; —"))
  const data = html.match(/<script data-static-head type="application\/ld\+json">([^<]*)<\/script>/)
  assert.ok(data, "the structured data holds no raw <")
  assert.equal(JSON.parse(data[1]!)["@graph"][1].name, finals!.content.tournament.name)
})

test("the sitemap lists every page at its public address, with the day it last changed", () => {
  const sitemap = renderSitemap(build(), SITE)
  assert.ok(sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>'))
  assert.ok(sitemap.includes("<url><loc>https://athahub.com/stream/</loc><lastmod>2026-11-11</lastmod></url>"))
  assert.ok(sitemap.includes("<url><loc>https://athahub.com/stream/teams/a</loc><lastmod>2026-11-11</lastmod></url>"))
  assert.ok(
    sitemap.includes("<url><loc>https://athahub.com/stream/pages/team-b</loc><lastmod>2026-12-05</lastmod></url>"),
  )
  assert.ok(sitemap.includes("<url><loc>https://athahub.com/stream/credits</loc></url>"))
  assert.ok(!sitemap.includes("/teams/b<"))
  assert.ok(sitemap.includes("<loc>https://athahub.com/stream/competitions/c1/matches/F</loc>"))
  assert.ok(sitemap.includes("<loc>https://athahub.com/stream/posts/post-1</loc><lastmod>2026-12-06</lastmod>"))
  assert.ok(!sitemap.includes("/matches/series-f"), "a second address of a page is not listed")
  assert.ok(!sitemap.includes("/posts/post-3"), "a member's own post is not listed")
  assert.ok(!sitemap.includes("/stream/players<"), "the old list of players only leads to the teams")
  assert.equal(sitemap.match(/<url>/g)?.length, 23)
})

test("two pages with one title are reported, so search results do not mix them up", () => {
  const catalog = streamCatalog()
  catalog.pages = [...catalog.pages, page("TEAM", "dup", "dup", "Đội A", { entityId: "zz" })]
  const repeated = repeatedMeta(buildStaticPages(catalog, { basePath: "/stream/" }))
  assert.ok(
    repeated.some((line) => line.startsWith("title: /teams/a and /pages/dup")),
    repeated.join("\n"),
  )
})

test("a match's card names both teams, the round and the score, at its competition's address", () => {
  const catalog = streamCatalog()
  const pages = build()
  const final = byPath(pages, "/competitions/c1/matches/F")
  assert.equal(final.meta.title, `Đội A vs Đội B — AWC 2026 · ${STREAM_SITE_NAME}`)
  assert.equal(final.meta.heading, "Đội A vs Đội B")
  assert.ok(final.meta.description?.includes("AWC 2026: Đội A 3–1 Đội B."), final.meta.description)
  assert.deepEqual(final.meta.image, { url: "/media/awc.png" }, "the tournament's logo, as it has no key art")
  assert.equal(final.meta.noindex, false)
  assert.deepEqual(
    final.meta.breadcrumbs?.map((crumb) => crumb.path),
    ["/", "/competitions", "/competitions/c1", "/competitions/c1/matches/F"],
  )
  assert.ok(final.body.includes("Tỷ số: 3–1"))
  assert.ok(final.body.includes('<a href="/stream/teams/a">Đội A</a> – <a href="/stream/pages/team-b">Đội B</a>'))
  const [entry] = competitionMatches([catalog.competitions[0]!])
  assert.deepEqual(matchMeta(entry!, "vi-VN"), final.meta, "the app says the same")
  assert.equal(matchMeta(entry!, "en-US").description?.endsWith("Lineups, drafts and every game."), true)
})

test("a match to come tells its day, and one whose teams are still open is not indexed", () => {
  const view = competition(
    [
      { key: "S1", a: "a", b: "b", scheduledAt: "2026-12-20T13:00:00Z" },
      { key: "S2", a: "c", b: "d" },
      { key: "F", a: winnerOf("S1"), b: winnerOf("S2") },
    ],
    { tournament: { name: "Giải đông", coverUrl: "/media/dong.jpg" } },
  )
  const [semi, other, final] = competitionMatches([view])
  const next = matchMeta(semi!, "vi-VN")
  assert.ok(next.description?.endsWith("Đội A gặp Đội B ngày 20/12/2026, BO5."), next.description)
  assert.deepEqual(next.image, { url: "/media/dong.jpg", wide: true })
  assert.ok(matchMeta(other!, "vi-VN").description?.endsWith("Đội C gặp Đội D, BO5."))
  assert.equal(matchMeta(final!, "vi-VN").noindex, true)
})

test("a match opened by its series has the same page at that address, which the sitemap leaves out", () => {
  const pages = build()
  const alias = pages.find((page) => page.address === "/matches/series-f")
  assert.ok(alias)
  assert.equal(alias.meta.path, "/competitions/c1/matches/F")
  assert.equal(repeatedMeta(pages).length, 0, repeatedMeta(pages).join("\n"))
})

test("a post is named by its title, or by its page and first words, and led by its picture or its video", () => {
  const pages = build()
  const news = byPath(pages, "/posts/post-1")
  assert.equal(news.meta.title, `Đội B vào chung kết — ${STREAM_SITE_NAME}`)
  assert.equal(news.meta.description, "Đội B thắng Đội A sau năm ván. Chung kết diễn ra tối nay.")
  assert.deepEqual(news.meta.image, { url: "/media/post-1.jpg", wide: true })
  assert.equal(news.meta.type, "article")
  assert.equal(news.meta.published, "2026-12-06T09:00:00Z")
  assert.equal(news.meta.about?.["@type"], "NewsArticle")
  assert.ok(news.body.includes("<p>Đội B thắng Đội A sau năm ván.</p><p>Chung kết diễn ra tối nay.</p>"))
  assert.ok(news.body.includes('Đăng bởi: <a href="/stream/pages/team-b">Đội B</a>'))
  const video = byPath(pages, "/posts/post-2")
  assert.equal(video.meta.heading, "APL: Xem lại pha giao tranh quyết định.")
  assert.deepEqual(video.meta.image, { url: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg", wide: true })
  const own = byPath(pages, "/posts/post-3")
  assert.equal(own.meta.noindex, true, "a member's own post is shared but not indexed")
  assert.equal(own.meta.image, null, "the site's card stands in")
  assert.equal(own.meta.heading, "Người xem: Chúc mừng cả đội!")
  const catalog = streamCatalog()
  assert.deepEqual(postMeta(catalog.posts[0]!, "vi-VN"), news.meta, "the app says the same")
})
