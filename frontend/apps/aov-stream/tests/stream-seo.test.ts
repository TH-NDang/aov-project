import assert from "node:assert/strict"
import { test } from "node:test"
import { localeText } from "@aov/ui/lib/locale-text"
import {
  channelsMeta,
  competitionMeta,
  homeMeta,
  playerMeta,
  profileKindWords,
  profileMeta,
  teamMeta,
  teamsMeta,
} from "../src/lib/seo/page-meta.ts"
import { parseStreamUrl, streamBasePath } from "../src/lib/seo/site-url.ts"
import {
  buildStaticPages,
  renderSitemap,
  renderStaticPage,
  repeatedMeta,
  type StreamStaticPage,
} from "../src/lib/seo/static-pages.ts"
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

const build = () => buildStaticPages(streamCatalog(), { basePath: "/stream/" })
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

test("every list, competition, team, player, person and published page gets one page", () => {
  const paths = build()
    .map((page) => page.meta.path)
    .sort()
  assert.deepEqual(paths, [
    "/",
    "/channels",
    "/competitions",
    "/competitions/c1",
    "/competitions/c2",
    "/credits",
    "/pages/apl",
    "/pages/garena",
    "/pages/host",
    "/pages/lai",
    "/pages/team-b",
    "/people/s1",
    "/players/p1",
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

test("a competition's page tells its dates, champion, circuit, organizer and teams, with links under the base path", () => {
  const { meta, body, lastmod } = byPath(build(), "/competitions/c1")
  assert.equal(meta.title, "AWC 2026 — AOV Stream")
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
  assert.equal(team.meta.title, "Đội A — Đội tuyển · AOV Stream")
  assert.equal(team.lastmod, "2026-11-11T08:00:00Z")
  assert.ok(team.body.includes('<a href="/stream/competitions/c1">AWC 2026</a> (hạng 1)'))
  assert.ok(team.body.includes('<a href="/stream/competitions/c2">Giải mùa xuân</a>'))
  assert.ok(team.body.includes("Thành tích: 2 lần vô địch"), "a won both finals")
  const player = byPath(pages, "/players/p1")
  assert.equal(player.meta.title, "BEO — Tuyển thủ · AOV Stream")
  assert.deepEqual(player.meta.about, {
    "@type": "Person",
    name: "BEO",
    memberOf: { "@type": "SportsTeam", name: "Đội A" },
  })
  assert.ok(player.body.includes("Vị trí: Đường giữa"))
  assert.ok(player.body.includes('— <a href="/stream/teams/c">Đội C</a>'))
  assert.equal(player.meta.image, undefined, "no player photo")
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
  assert.equal(team.meta.title, "Đội B — Đội tuyển · AOV Stream")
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

  assert.equal(teamMeta("a", finals!.content.teams.a!, en).title, "Đội A — Team · AOV Stream")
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
  assert.ok(!sitemap.includes("/stream/players<"), "the old list of players only leads to the teams")
  assert.equal(sitemap.match(/<url>/g)?.length, 16)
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
