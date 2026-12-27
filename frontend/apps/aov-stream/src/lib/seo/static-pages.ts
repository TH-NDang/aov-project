import type {
  CommunityProfile,
  CompetitionView,
  FeedPost,
  Lane,
  PlayerContent,
  TeamContent,
} from "@aov/community-contracts"
import { personRoleLabels } from "@aov/community-contracts/pages"
import { localeText, type LocaleText } from "@aov/ui/lib/locale-text"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { competitionChampion, finalTable } from "../champion-model.ts"
import { competitionRegionName } from "../competition-filters.ts"
import { byRecency, codeName, COMPETITION_TYPE_NAMES, TIER_NAMES, VENUE_MODE_NAMES } from "../competition-model.ts"
import { circuitIdOf } from "../directory-model.ts"
import { isTitleSeason, newestFirst, personProfile } from "../participant-model.ts"
import { PEOPLE_PLACE, pageRoleOf } from "../people-lists.ts"
import { finishPlaces } from "../podium.ts"
import { plainReferences } from "../reference-model.ts"
import { knownTeams, LAND_CODES, landsAt, playingAt, teamFeats } from "../team-influence.ts"
import { LANE_NAMES } from "../tournament-model.ts"
import { competitionMatches, matchSeriesId } from "../match-model.ts"
import { matchRound, matchSides } from "../match-schedule.ts"
import { STREAM_SITE_NAME, streamHeadHtml, streamPageUrl, type StreamPageMeta } from "../stream-head.ts"
import {
  channelsMeta,
  competitionMeta,
  competitionsMeta,
  creditsMeta,
  homeMeta,
  liveMeta,
  matchMeta,
  officialMeta,
  personMeta,
  plannedDay,
  playerMeta,
  postMeta,
  profileKindWords,
  profileMeta,
  profilePath,
  seriesPath,
  teamMapMeta,
  teamMeta,
  teamsMeta,
} from "./page-meta.ts"

/*
 * One static page for every public address of Stream that does not depend on the reader: the lists, each competition
 * and match, team, player, person, published page and post. They are written in Vietnamese, the language Stream opens in, since a
 * reader's language is a setting of their browser and not part of the address (ADR-062).
 */

/** What anonymous readers can see, as the prerender script reads it from the public API. */
export interface StreamCatalog {
  /** Every published competition, whole, as the API orders them, with names written as Stream shows them. */
  competitions: readonly CompetitionView[]
  /** Every published page, its player's name written as Stream shows it. */
  pages: readonly CommunityProfile[]
  /** Every published post of the public feed, newest first. */
  posts: readonly FeedPost[]
}

export interface StreamStaticPage {
  meta: StreamPageMeta
  body: string
  /** When what the page shows last changed, as the sitemap tells it. */
  lastmod?: string | null
  /**
   * Where the file is written when it is not the page's own address: a second address of the same page, such as a
   * match opened by its series. Its head names the page's own address, and the sitemap leaves it out.
   */
  address?: string
}

export interface StaticPageOptions {
  /** The path Stream is served under, with its closing slash, such as /stream/. Links in the pages start with it. */
  basePath: string
  /** The language the pages are written in. */
  locale?: string
  /** The moment the pages are written at, which decides what a team's places are still worth. */
  now?: number
}

export const STATIC_LOCALE = "vi-VN"

/** The newest competitions the home page lists. */
const HOME_COMPETITIONS = 12

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")

const list = (rows: readonly string[]) =>
  rows.length ? `<ul>${rows.map((row) => `<li>${row}</li>`).join("")}</ul>` : ""
const section = (heading: string, content: string) => (content ? `<h2>${escapeHtml(heading)}</h2>${content}` : "")
const paragraphs = (text: string | null | undefined) =>
  (text ?? "")
    .split(/\n\s*\n/)
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((part) => `<p>${escapeHtml(part)}</p>`)
    .join("")
/** Facts as label and value, those without a value left out. */
const facts = (rows: readonly (readonly [string, string | null | undefined])[]) =>
  list(rows.flatMap(([label, value]) => (value ? [`${escapeHtml(label)}: ${value}`] : [])))

/** The newest of some dates, as the API writes them. */
const newest = (dates: readonly (string | null | undefined)[]) =>
  dates.reduce<string | null>((best, date) => (date && (!best || date > best) ? date : best), null)

interface TeamEntry {
  team: TeamContent
  views: CompetitionView[]
}
interface PlayerSeason {
  view: CompetitionView
  teamId: string | null
  lane: Lane | null
}
interface PlayerEntry {
  player: PlayerContent
  seasons: PlayerSeason[]
}

/** Builds every static page; the same catalog and moment always give the same pages. */
export function buildStaticPages(catalog: StreamCatalog, options: StaticPageOptions): StreamStaticPage[] {
  const locale = options.locale ?? STATIC_LOCALE
  const now = options.now ?? Date.now()
  const say: LocaleText = localeText(locale)
  const href = (path: string) => `${options.basePath}${path === "/" ? "" : path.slice(1)}`
  const link = (path: string, text: string) => `<a href="${escapeHtml(href(path))}">${escapeHtml(text)}</a>`

  // Newest first, as the team and player pages of the app read them, so a team is named as its newest season names it.
  const views = newestFirst([...catalog.competitions])
  const published = catalog.pages.filter((page) => page.published && page.content)
  const entityPages = new Map(
    published.filter((page) => page.entityId).map((page) => [`${page.kind}:${page.entityId}`, page] as const),
  )
  const pagesById = new Map(published.map((page) => [page.id, page] as const))

  const teams = new Map<string, TeamEntry>()
  const players = new Map<string, PlayerEntry>()
  const people = new Map<string, string>()
  for (const view of views) {
    const { content } = view
    for (const [id, team] of Object.entries(content.teams)) {
      const entry = teams.get(id) ?? { team, views: [] }
      entry.views.push(view)
      teams.set(id, entry)
    }
    for (const [id, player] of Object.entries(content.players)) {
      const line = content.rosters.find((row) => row.playerId === id)
      const entry = players.get(id) ?? { player, seasons: [] }
      entry.seasons.push({ view, teamId: line?.teamId ?? null, lane: line?.lane ?? null })
      players.set(id, entry)
    }
    for (const [id, person] of Object.entries(content.people ?? {})) if (!people.has(id)) people.set(id, person.name)
  }

  // Working the places out reads a competition's brackets, so each competition does it once.
  const placesOf = new Map<string, Map<string, string>>()
  const place = (view: CompetitionView, teamId: string | null) => {
    if (!teamId) return null
    let places = placesOf.get(view.id)
    if (!places) placesOf.set(view.id, (places = finishPlaces(view)))
    return places.get(teamId) ?? null
  }

  const teamTarget = (id: string) => {
    const page = entityPages.get(`TEAM:${id}`)
    return page ? profilePath(page.code) : teamMeta(id, null, say).path
  }
  const playerTarget = (id: string) => {
    const page = entityPages.get(`PLAYER:${id}`)
    return page ? profilePath(page.code) : playerMeta(id, null, null, say).path
  }
  const personTarget = (id: string) => {
    const page = pagesById.get(id)
    return page ? profilePath(page.code) : personMeta(id, null, say).path
  }
  const teamLink = (id: string | null | undefined, team: Pick<TeamContent, "name"> | null | undefined) =>
    team ? (id && teams.has(id) ? link(teamTarget(id), team.name) : escapeHtml(team.name)) : ""
  const placeWords = (value: string | null) => (value ? say(`hạng ${value}`, `place ${value}`) : "")
  const day = (value: string | null | undefined) =>
    value && /^\d{4}-\d{2}-\d{2}/.test(value) ? formatCalendarDate(value.slice(0, 10), undefined, locale) : null
  const dates = ({ content: { tournament } }: CompetitionView) => {
    const [from, to] = [day(tournament.startsOn), day(tournament.endsOn)]
    return from && to && from !== to
      ? `${from} – ${to}`
      : (from ?? to ?? (tournament.year ? String(tournament.year) : null))
  }
  /** A competition as a list line: its name, then when and where. */
  const competitionLine = (view: CompetitionView, extra: readonly string[] = []) => {
    const region = view.content.tournament.region
    const details = [dates(view), region && competitionRegionName(region, locale), ...extra].filter(Boolean)
    return `${link(competitionMeta(view, say).path, view.content.tournament.name)}${details.length ? ` — ${escapeHtml(details.join(" · "))}` : ""}`
  }
  const seasonLine = (view: CompetitionView, teamId: string | null, withTeam: boolean) => {
    const team = teamId ? view.content.teams[teamId] : null
    const where = withTeam && team ? ` — ${teamLink(teamId, team)}` : ""
    const finish = placeWords(place(view, teamId))
    return `${link(competitionMeta(view, say).path, view.content.tournament.name)}${where}${finish ? ` (${escapeHtml(finish)})` : ""}`
  }
  const titlesOf = (seasons: readonly { view: CompetitionView; teamId: string | null }[]) =>
    seasons.filter(({ view, teamId }) => isTitleSeason({ view, place: place(view, teamId) })).length
  const count = (value: number, words: string) => (value ? `${value} ${words}` : null)

  const pageOf = (
    meta: StreamPageMeta,
    content: string,
    lastmod?: string | null,
    { lead = true }: { lead?: boolean } = {},
  ): StreamStaticPage => {
    const trail = (meta.breadcrumbs ?? []).map((crumb) => link(crumb.path, crumb.name)).join(" › ")
    const sections = [
      ["/competitions", say("Giải đấu", "Tournaments")],
      ...PEOPLE_PLACE.map((entry) => [entry.path, say(...entry.name)] as const),
    ] as const
    const header = `<header>${link("/", STREAM_SITE_NAME)}<nav aria-label="${escapeHtml(say("Mục lục", "Contents"))}">${list(sections.map(([path, name]) => link(path, name)))}</nav></header>`
    const body = `<div data-prerendered>${header}<main>${trail ? `<p>${trail}</p>` : ""}<h1>${escapeHtml(meta.heading ?? meta.title)}</h1>${lead && meta.description ? `<p>${escapeHtml(meta.description)}</p>` : ""}${content}</main></div>`
    return { meta, body, lastmod }
  }

  const allDates = views.map((view) => view.publishedAt)
  const pages: StreamStaticPage[] = []

  pages.push(
    pageOf(
      homeMeta(say),
      section(
        say("Giải đấu mới nhất", "Latest tournaments"),
        list(
          [...views]
            .sort(byRecency)
            .slice(0, HOME_COMPETITIONS)
            .map((view) => competitionLine(view)),
        ),
      ),
      newest(allDates),
    ),
    pageOf(
      competitionsMeta(say),
      list([...views].sort(byRecency).map((view) => competitionLine(view))),
      newest(allDates),
    ),
  )

  const byName = <T>(rows: readonly (readonly [string, T])[], name: (value: T) => string) =>
    [...rows].sort(([, a], [, b]) => name(a).localeCompare(name(b), locale))
  // The players and the staff stand with their teams in the app's one list; here each kind gets its own part, so every
  // page of theirs is a link away from a list.
  const channels = published.filter(
    (page) => page.kind === "ORGANIZATION" || (page.kind === "PERSON" && pageRoleOf(page) === "CREATOR"),
  )
  const channelList = (rows: typeof channels) =>
    list(
      byName(
        rows.map((page) => [page.code, page] as const),
        (page) => page.content!.name,
      ).map(([code, page]) => link(profilePath(code), page.content!.name)),
    )
  const official = channels.filter(({ kind }) => kind === "ORGANIZATION")
  // The page draws the map; what it says in words is each country's teams, the most influential first.
  const feats = teamFeats(views, now)
  const lands = landsAt(feats, knownTeams(views), playingAt(feats, now), now)
  pages.push(
    pageOf(
      teamsMeta(say),
      [
        section(
          say("Đội tuyển", "Teams"),
          list(byName([...teams], ({ team }) => team.name).map(([id, { team }]) => link(teamTarget(id), team.name))),
        ),
        section(
          say("Tuyển thủ", "Players"),
          list(
            byName([...players], ({ player }) => player.nickname).map(([id, { player }]) =>
              link(playerTarget(id), player.nickname),
            ),
          ),
        ),
        section(
          say("Nhân sự", "Staff"),
          list(byName([...people], (name) => name).map(([id, name]) => link(personTarget(id), name))),
        ),
      ].join(""),
      newest(allDates),
    ),
    pageOf(
      teamMapMeta(say),
      LAND_CODES.flatMap((code) => {
        const rows = lands.get(code)
        const name = competitionRegionName(code, locale)
        return rows ? [section(name, list(rows.map((team) => link(teamTarget(team.id), team.name))))] : []
      }).join(""),
      newest(allDates),
    ),
    pageOf(channelsMeta(say), channelList(channels), newest(channels.map((page) => page.updatedAt))),
    // What is on changes by the minute, so these two name the channels whose broadcasts and videos they show.
    pageOf(liveMeta(say), channelList(channels), newest(channels.map((page) => page.updatedAt))),
    pageOf(officialMeta(say), channelList(official), newest(official.map((page) => page.updatedAt))),
    pageOf(
      creditsMeta(say),
      paragraphs(
        say(
          `Logo, tên và nhãn hiệu của đội tuyển, giải đấu và ban tổ chức thuộc về chủ sở hữu tương ứng. ${STREAM_SITE_NAME} dùng chúng để người xem nhận ra đội và giải, không phải để nhận là của mình hay ngụ ý được bảo trợ.`,
          `The logos, names and trademarks of teams, tournaments and organizers belong to their owners. ${STREAM_SITE_NAME} shows them so viewers recognise a team or a tournament, not to claim them or to suggest an endorsement.`,
        ),
      ),
    ),
  )

  for (const view of views) {
    const { tournament, circuit, organizer, teams: entrants } = view.content
    const winner = competitionChampion(view)
    const circuitPage = circuitIdOf(view) && pagesById.get(circuitIdOf(view)!)
    const organizerPage = organizer && pagesById.get(organizer.id)
    const champion =
      winner &&
      [
        teamLink(winner.winner.id, winner.winner),
        winner.runnerUp &&
          say(
            `thắng ${teamLink(winner.runnerUp.id, winner.runnerUp)}`,
            `over ${teamLink(winner.runnerUp.id, winner.runnerUp)}`,
          ),
        winner.score && escapeHtml(winner.score),
      ]
        .filter(Boolean)
        .join(" ")
    const finals = finalTable(view).map((row) => `${escapeHtml(row.place)}. ${teamLink(row.team.id, row.team)}`)
    const content = [
      facts([
        [say("Thời gian", "Dates"), dates(view) && escapeHtml(dates(view)!)],
        [say("Khu vực", "Region"), tournament.region && escapeHtml(competitionRegionName(tournament.region, locale))],
        [say("Hạng giải", "Tier"), escapeHtml(codeName(TIER_NAMES, tournament.tier, say) ?? "")],
        [say("Loại giải", "Type"), escapeHtml(codeName(COMPETITION_TYPE_NAMES, tournament.competitionType, say) ?? "")],
        [say("Hình thức", "Format"), escapeHtml(codeName(VENUE_MODE_NAMES, tournament.venueMode, say) ?? "")],
        [
          say("Hệ thống giải", "Circuit"),
          circuitPage
            ? link(profilePath(circuitPage.code), circuitPage.content!.name)
            : circuit && escapeHtml(circuit.name),
        ],
        [
          say("Ban tổ chức", "Organizer"),
          organizerPage
            ? link(profilePath(organizerPage.code), organizerPage.content!.name)
            : organizer && escapeHtml(organizer.name),
        ],
        [say("Vô địch", "Champion"), champion],
      ]),
      section(say("Thứ hạng chung cuộc", "Final standings"), list(finals)),
      section(
        say("Đội tham gia", "Teams"),
        list(byName(Object.entries(entrants), (team) => team.name).map(([id, team]) => teamLink(id, team))),
      ),
    ].join("")
    pages.push(pageOf(competitionMeta(view, say), content, view.publishedAt))
  }

  for (const entry of competitionMatches(views)) {
    const meta = matchMeta(entry, locale)
    const sides = matchSides(entry, locale)
    const scored = sides.every((side) => side.score != null)
    const when = plannedDay(entry, locale)
    const content = facts([
      [
        say("Giải đấu", "Tournament"),
        link(competitionMeta(entry.competition, say).path, entry.competition.content.tournament.name),
      ],
      [say("Vòng", "Round"), matchRound(entry, locale) && escapeHtml(matchRound(entry, locale)!)],
      [say("Ngày", "Date"), when && escapeHtml(when)],
      [say("Thể thức", "Format"), escapeHtml(`BO${entry.match.bestOf}`)],
      [say("Tỷ số", "Score"), scored ? escapeHtml(`${sides[0].score}–${sides[1].score}`) : null],
      [
        say("Hai đội", "Teams"),
        sides
          .map((side) => (side.known ? teamLink(side.teamId, { name: side.fullName }) : escapeHtml(side.fullName)))
          .join(" – "),
      ],
    ])
    const page = pageOf(meta, content, entry.competition.publishedAt)
    pages.push(page)
    const seriesId = matchSeriesId(entry)
    if (seriesId) pages.push({ ...page, address: seriesPath(seriesId) })
  }

  for (const item of catalog.posts) {
    const { post, page } = item
    const meta = postMeta(item, locale)
    const by = page ? link(profilePath(page.code), page.name) : escapeHtml(post.authorName)
    const content = [
      paragraphs(plainReferences(post.body ?? "")),
      facts([
        [say("Đăng bởi", "Posted by"), by],
        [say("Ngày đăng", "Published"), day(post.createdAt) && escapeHtml(day(post.createdAt)!)],
      ]),
    ].join("")
    pages.push(pageOf(meta, content, post.createdAt, { lead: false }))
  }

  const teamContent = (id: string, entry: TeamEntry) => {
    const seasons = entry.views.map((view) => ({ view, teamId: id }))
    return [
      facts([
        [say("Tên viết tắt", "Short name"), entry.team.shortName && escapeHtml(entry.team.shortName)],
        [say("Thành tích", "Record"), count(titlesOf(seasons), say("lần vô địch", "titles"))],
      ]),
      section(
        say("Các giải đã tham gia", "Tournaments played"),
        list(seasons.map(({ view }) => seasonLine(view, id, false))),
      ),
    ].join("")
  }
  const playerContent = (entry: PlayerEntry) => {
    const lane = entry.player.lane ?? entry.seasons.find((season) => season.lane)?.lane
    const current = entry.seasons[0]
    const currentTeam = current?.teamId ? current.view.content.teams[current.teamId] : null
    return [
      facts([
        [say("Vị trí", "Position"), lane && escapeHtml(codeName(LANE_NAMES, lane, say) ?? "")],
        [say("Đội gần nhất", "Latest team"), currentTeam && teamLink(current!.teamId, currentTeam)],
        [say("Thành tích", "Record"), count(titlesOf(entry.seasons), say("lần vô địch", "titles"))],
      ]),
      section(
        say("Các giải đã thi đấu", "Tournaments played"),
        list(entry.seasons.map(({ view, teamId }) => seasonLine(view, teamId, true))),
      ),
    ].join("")
  }
  const personContent = (id: string) => {
    const profile = personProfile(views, id)
    if (!profile) return ""
    return [
      facts([[say("Vai trò", "Roles"), escapeHtml(profile.roles.map((role) => personRoleLabels[role]).join(", "))]]),
      section(
        say("Các mùa giải", "Seasons"),
        list(
          profile.seasons.map((season) => {
            const roles = season.roles.map(({ role, title }) => title || personRoleLabels[role]).join(", ")
            const team = season.team ? ` — ${teamLink(season.teamId, season.team)}` : ""
            return `${link(competitionMeta(season.view, say).path, season.view.content.tournament.name)}${team}${roles ? ` (${escapeHtml(roles)})` : ""}`
          }),
        ),
      ),
    ].join("")
  }

  for (const [id, entry] of teams)
    if (!entityPages.has(`TEAM:${id}`))
      pages.push(
        pageOf(teamMeta(id, entry.team, say), teamContent(id, entry), newest(entry.views.map((v) => v.publishedAt))),
      )
  for (const [id, entry] of players)
    if (!entityPages.has(`PLAYER:${id}`)) {
      const current = entry.seasons[0]
      const team = current?.teamId ? (current.view.content.teams[current.teamId] ?? null) : null
      pages.push(
        pageOf(
          playerMeta(id, entry.player, team, say),
          playerContent(entry),
          newest(entry.seasons.map((season) => season.view.publishedAt)),
        ),
      )
    }
  for (const [id, name] of people)
    if (!pagesById.has(id))
      pages.push(
        pageOf(
          personMeta(id, name, say),
          personContent(id),
          newest(views.filter((view) => view.content.people?.[id]).map((view) => view.publishedAt)),
        ),
      )

  for (const profile of published) {
    const content = profile.content!
    const team = profile.kind === "TEAM" && profile.entityId ? teams.get(profile.entityId) : undefined
    const player = profile.kind === "PLAYER" && profile.entityId ? players.get(profile.entityId) : undefined
    const related =
      profile.kind === "CIRCUIT"
        ? views.filter((view) => circuitIdOf(view) === profile.id)
        : profile.kind === "ORGANIZATION"
          ? views.filter((view) => view.content.organizer?.id === profile.id)
          : profile.kind === "PERSON"
            ? views.filter((view) => view.content.people?.[profile.id])
            : (team?.views ?? player?.seasons.map((season) => season.view) ?? [])
    const achievements = content.achievements.map(
      (row) => `${escapeHtml(row.title)}${row.placement ? ` — ${escapeHtml(row.placement)}` : ""}`,
    )
    const own =
      team && profile.entityId
        ? teamContent(profile.entityId, team)
        : player
          ? playerContent(player)
          : profile.kind === "PERSON"
            ? personContent(profile.id)
            : section(
                profile.kind === "CIRCUIT" ? say("Các mùa giải", "Seasons") : say("Giải đấu", "Tournaments"),
                list([...related].sort(byRecency).map((view) => competitionLine(view))),
              )
    const body = [
      paragraphs(plainReferences(content.biography ?? "")),
      own,
      section(say("Thành tích", "Achievements"), list(achievements)),
    ].join("")
    pages.push(
      pageOf(
        profileMeta(profile, profileKindWords(profile), say),
        body,
        newest([profile.updatedAt, ...related.map((view) => view.publishedAt)]),
      ),
    )
  }

  return pages
}

function renderHead(page: StreamStaticPage, siteUrl: string, locale: string) {
  return streamHeadHtml({ ...page.meta, locale }, siteUrl)
}

const replaceOnce = (html: string, pattern: RegExp, value: string, label: string) => {
  if (!pattern.test(html)) throw new Error(`The page template has no ${label}.`)
  // A function keeps "$" in published text from being read as a replacement pattern.
  return html.replace(pattern, () => value)
}

/** The app replaces the body when it starts, so what is written here is only ever read without JavaScript. */
export function renderStaticPage(template: string, page: StreamStaticPage, siteUrl: string, locale = STATIC_LOCALE) {
  let html = replaceOnce(
    template,
    /<title\b[^>]*>[\s\S]*?<\/title>/,
    `<title data-static-head>${escapeHtml(page.meta.title)}</title>`,
    "title",
  )
  html = replaceOnce(
    html,
    /<!-- seo:head -->[\s\S]*?<!-- \/seo:head -->/,
    `<!-- seo:head -->\n    ${renderHead(page, siteUrl, locale)}\n    <!-- /seo:head -->`,
    "head marker",
  )
  return replaceOnce(html, /<!-- seo:body -->/, page.body, "body marker")
}

/** Only the day: a full timestamp is valid too, but the day is what changes a page for a reader. */
const sitemapDate = (value: string | null | undefined) =>
  value && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null

export function renderSitemap(pages: readonly StreamStaticPage[], siteUrl: string) {
  const urls = pages
    .filter((page) => !page.meta.noindex && !page.address)
    .map((page) => {
      const lastmod = sitemapDate(page.lastmod)
      return `  <url><loc>${escapeHtml(streamPageUrl(siteUrl, page.meta.path)!)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`
    })
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`
}

/** Two pages sharing a title or a description compete with each other in search results. */
export function repeatedMeta(pages: readonly StreamStaticPage[]) {
  const repeated: string[] = []
  for (const field of ["title", "description"] as const) {
    const seen = new Map<string, string>()
    for (const page of pages) {
      const value = page.meta[field]
      if (!value || page.meta.noindex || page.address) continue
      const other = seen.get(value)
      if (other) repeated.push(`${field}: ${other} and ${page.meta.path}`)
      else seen.set(value, page.meta.path)
    }
  }
  return repeated
}
