import type { CommunityProfile, CompetitionView, PlayerContent, TeamContent } from "@aov/community-contracts"
import { personRoleLabels, profileKindLabels } from "@aov/community-contracts/pages"
import type { LocaleText } from "@aov/ui/lib/locale-text"
import { CHANNELS_PATH, PEOPLE_PLACE, profileListPath, TEAMS_PATH } from "../people-lists.ts"
import { plainReferences } from "../reference-model.ts"
import { pageSummary, STREAM_SITE_NAME, type StreamCrumb, type StreamPageMeta } from "../stream-head.ts"

/*
 * What each public page of Stream says about itself, in the words of `say`. The app passes the reader's language and the
 * static pages Vietnamese, so a page reads the same before and after the app starts (ADR-062).
 */

const HOME: StreamCrumb = { name: STREAM_SITE_NAME, path: "/" }
const trail = (...steps: StreamCrumb[]) => [HOME, ...steps]
const tournaments = (say: LocaleText): StreamCrumb => ({ name: say("Giải đấu", "Tournaments"), path: "/competitions" })
/** One of the lists of the scene's people: the teams with their players and staff, or the channels. */
const listCrumb = (path: string, say: LocaleText): StreamCrumb => {
  const list = PEOPLE_PLACE.find((entry) => entry.path === path)!
  return { name: say(...list.name), path: list.path }
}

/** The game, as schema.org's `sport` names it. */
const sport = (say: LocaleText) => say("Liên Quân Mobile", "Arena of Valor")

/** Addresses of a page's own channels, which tell search engines the page is about the same team or person. */
const officialLinks = (profile: CommunityProfile) =>
  (profile.content?.links ?? []).filter((link) => link.official && /^https?:\/\//i.test(link.url)).map(({ url }) => url)

export const competitionPath = (id: string) => `/competitions/${encodeURIComponent(id)}`
export const teamPath = (id: string) => `/teams/${encodeURIComponent(id)}`
export const playerPath = (id: string) => `/players/${encodeURIComponent(id)}`
export const personPath = (id: string) => `/people/${encodeURIComponent(id)}`
export const profilePath = (code: string) => `/pages/${encodeURIComponent(code)}`

export function homeMeta(say: LocaleText): StreamPageMeta {
  return {
    title: say(`${STREAM_SITE_NAME} — Giải đấu Liên Quân Mobile`, `${STREAM_SITE_NAME} — Arena of Valor esports`),
    heading: STREAM_SITE_NAME,
    description: say(
      "Bài viết và video mới về Liên Quân Mobile từ các kênh chính thức, nhà sáng tạo và cộng đồng.",
      "New posts and videos about Arena of Valor from the official channels, creators and the community.",
    ),
    path: "/",
    home: true,
  }
}

export function competitionsMeta(say: LocaleText): StreamPageMeta {
  const crumb = tournaments(say)
  return {
    title: say(`Giải đấu — ${STREAM_SITE_NAME}`, `Tournaments — ${STREAM_SITE_NAME}`),
    heading: crumb.name,
    description: say(
      "Các giải đấu Liên Quân Mobile: lịch thi đấu, kết quả, bảng xếp hạng và đội tuyển.",
      "Arena of Valor tournaments: schedule, results, standings and teams.",
    ),
    path: crumb.path,
    breadcrumbs: trail(crumb),
  }
}

/** The teams that play, with their players and staff. */
export function teamsMeta(say: LocaleText): StreamPageMeta {
  const crumb = listCrumb(TEAMS_PATH, say)
  return {
    title: `${crumb.name} — ${STREAM_SITE_NAME}`,
    heading: crumb.name,
    description: say(
      "Các đội Liên Quân Mobile đang thi đấu: đội hình, huấn luyện viên và trận sắp tới.",
      "The Arena of Valor teams that play now: rosters, coaches and next matches.",
    ),
    path: crumb.path,
    breadcrumbs: trail(crumb),
  }
}

/** The official channels of each region and the creators'. */
export function channelsMeta(say: LocaleText): StreamPageMeta {
  const crumb = listCrumb(CHANNELS_PATH, say)
  return {
    title: `${crumb.name} — ${STREAM_SITE_NAME}`,
    heading: crumb.name,
    description: say(
      "Các kênh Liên Quân Mobile chính thức của từng khu vực và nhà sáng tạo, cùng video mới nhất của từng kênh.",
      "The official Arena of Valor channels of each region and the creators, with the newest video of each.",
    ),
    path: crumb.path,
    breadcrumbs: trail(crumb),
  }
}

export function creditsMeta(say: LocaleText): StreamPageMeta {
  const heading = say("Bản quyền và nguồn", "Rights and sources")
  return {
    title: say(`Bản quyền và nguồn — ${STREAM_SITE_NAME}`, `Rights and sources — ${STREAM_SITE_NAME}`),
    heading,
    description: say(
      `Nguồn và giấy phép của logo, hình ảnh và dữ liệu dùng trên ${STREAM_SITE_NAME}.`,
      `Sources and licences of the logos, images and data used on ${STREAM_SITE_NAME}.`,
    ),
    path: "/credits",
    breadcrumbs: trail({ name: heading, path: "/credits" }),
  }
}

const ATTENDANCE: Record<string, string> = {
  ONLINE: "https://schema.org/OnlineEventAttendanceMode",
  OFFLINE: "https://schema.org/OfflineEventAttendanceMode",
  HYBRID: "https://schema.org/MixedEventAttendanceMode",
}

/** At most this many teams are named as competitors in a tournament's structured data. */
const COMPETITORS = 64

export function competitionMeta(view: CompetitionView, say: LocaleText): StreamPageMeta {
  const { tournament, circuit, organizer, teams } = view.content
  const name = tournament.name
  const path = competitionPath(view.id)
  const day = (value: string | null | undefined) =>
    value && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null
  const [startDate, endDate] = [day(tournament.startsOn), day(tournament.endsOn)]
  const competitors = Object.values(teams).slice(0, COMPETITORS)
  return {
    title: `${name} — ${STREAM_SITE_NAME}`,
    heading: name,
    description: say(
      `${name}: lịch thi đấu, kết quả, bảng xếp hạng và đội tuyển giải Liên Quân Mobile.`,
      `${name}: schedule, results, standings and teams of the Arena of Valor tournament.`,
    ),
    path,
    breadcrumbs: trail(
      tournaments(say),
      ...(circuit?.published && circuit.code ? [{ name: circuit.name, path: profilePath(circuit.code) }] : []),
      { name, path },
    ),
    image: tournament.coverUrl || tournament.logoUrl || null,
    about: {
      "@type": "SportsEvent",
      name,
      sport: sport(say),
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
      ...(tournament.venueMode && ATTENDANCE[tournament.venueMode]
        ? { eventAttendanceMode: ATTENDANCE[tournament.venueMode] }
        : {}),
      ...(organizer?.name ? { organizer: { "@type": "Organization", name: organizer.name } } : {}),
      ...(competitors.length
        ? { competitor: competitors.map((team) => ({ "@type": "SportsTeam", name: team.name })) }
        : {}),
    },
  }
}

const teamAbout = (team: Pick<TeamContent, "name" | "shortName">, say: LocaleText, sameAs: string[] = []) => ({
  "@type": "SportsTeam",
  name: team.name,
  ...(team.shortName && team.shortName !== team.name ? { alternateName: team.shortName } : {}),
  sport: sport(say),
  ...(sameAs.length ? { sameAs } : {}),
})

/** A team without a page of its own, as its competitions show it; null while it is not known. */
export function teamMeta(teamId: string, team: TeamContent | null, say: LocaleText): StreamPageMeta {
  const path = teamPath(teamId)
  if (!team) return { title: say(`Đội tuyển — ${STREAM_SITE_NAME}`, `Team — ${STREAM_SITE_NAME}`), path }
  return {
    title: say(`${team.name} — Đội tuyển · ${STREAM_SITE_NAME}`, `${team.name} — Team · ${STREAM_SITE_NAME}`),
    heading: team.name,
    description: say(
      `${team.name}, đội tuyển Liên Quân Mobile: đội hình, lịch thi đấu và kết quả các giải.`,
      `${team.name}, Arena of Valor team: roster, schedule and tournament results.`,
    ),
    path,
    breadcrumbs: trail(listCrumb(TEAMS_PATH, say), { name: team.name, path }),
    image: team.logoUrl || null,
    about: teamAbout(team, say),
  }
}

/** A player without a page of its own; `team` is the one of their newest competition. No photo: ADR-062. */
export function playerMeta(
  playerId: string,
  player: PlayerContent | null,
  team: TeamContent | null,
  say: LocaleText,
): StreamPageMeta {
  const path = playerPath(playerId)
  if (!player) return { title: say(`Tuyển thủ — ${STREAM_SITE_NAME}`, `Player — ${STREAM_SITE_NAME}`), path }
  const name = player.nickname
  return {
    title: say(`${name} — Tuyển thủ · ${STREAM_SITE_NAME}`, `${name} — Player · ${STREAM_SITE_NAME}`),
    heading: name,
    description: say(
      `${name}, tuyển thủ Liên Quân Mobile: đội tuyển, các giải đã thi đấu và thành tích.`,
      `${name}, Arena of Valor player: teams, tournaments played and achievements.`,
    ),
    path,
    breadcrumbs: trail(listCrumb(TEAMS_PATH, say), { name, path }),
    about: {
      "@type": "Person",
      name,
      ...(team ? { memberOf: { "@type": "SportsTeam", name: team.name } } : {}),
    },
  }
}

/** Someone of a broadcast or a team's staff without a published page. */
export function personMeta(pageId: string, name: string | null, say: LocaleText): StreamPageMeta {
  const path = personPath(pageId)
  if (!name) return { title: say(`Nhân sự — ${STREAM_SITE_NAME}`, `Staff — ${STREAM_SITE_NAME}`), path }
  return {
    title: say(`${name} — Nhân sự · ${STREAM_SITE_NAME}`, `${name} — Staff · ${STREAM_SITE_NAME}`),
    heading: name,
    description: say(
      `${name}, nhân sự các giải Liên Quân Mobile: vai trò và các mùa giải đã tham gia.`,
      `${name}, Arena of Valor tournament staff: roles and seasons worked.`,
    ),
    path,
    breadcrumbs: trail(listCrumb(TEAMS_PATH, say), { name, path }),
    about: { "@type": "Person", name },
  }
}

/** What a page is, in Vietnamese: a person's roles, or else its kind. The app words it in the reader's language. */
export function profileKindWords(profile: Pick<CommunityProfile, "kind" | "content">) {
  return (
    (profile.kind === "PERSON" && profile.content?.personRoles?.map((role) => personRoleLabels[role]).join(", ")) ||
    profileKindLabels[profile.kind]
  )
}

/**
 * A published page: a team, player, person, organization or tournament circuit. `kind` says what it is in the language
 * of `say`, as profileKindWords does in Vietnamese.
 */
export function profileMeta(profile: CommunityProfile, kind: string, say: LocaleText): StreamPageMeta {
  const content = profile.content!
  const name = content.name
  const path = profilePath(profile.code)
  const summary = pageSummary(plainReferences(content.biography ?? ""))
  const sameAs = officialLinks(profile)
  const own = { name, path }
  const image = content.avatarUrl || null
  if (profile.kind === "CIRCUIT")
    return {
      title: say(`${name} — Hệ thống giải · ${STREAM_SITE_NAME}`, `${name} — Tournament circuit · ${STREAM_SITE_NAME}`),
      heading: name,
      description:
        summary ||
        say(
          `${name}: các mùa giải, lịch thi đấu và kết quả Liên Quân Mobile.`,
          `${name}: seasons, schedule and results of Arena of Valor tournaments.`,
        ),
      path,
      breadcrumbs: trail(tournaments(say), own),
      image,
      about: { "@type": "SportsOrganization", name, sport: sport(say), ...(sameAs.length ? { sameAs } : {}) },
    }
  const title =
    profile.kind === "TEAM"
      ? say(`${name} — Đội tuyển · ${STREAM_SITE_NAME}`, `${name} — Team · ${STREAM_SITE_NAME}`)
      : profile.kind === "PLAYER"
        ? say(`${name} — Tuyển thủ · ${STREAM_SITE_NAME}`, `${name} — Player · ${STREAM_SITE_NAME}`)
        : `${name} — ${STREAM_SITE_NAME}`
  return {
    title,
    heading: name,
    description:
      summary ||
      say(
        `${name} (${kind}) trên ${STREAM_SITE_NAME}: thông tin, thành tích và các giải Liên Quân Mobile.`,
        `${name} (${kind}) on ${STREAM_SITE_NAME}: profile, achievements and Arena of Valor tournaments.`,
      ),
    path,
    breadcrumbs: trail(listCrumb(profileListPath(profile), say), own),
    image,
    about:
      profile.kind === "TEAM"
        ? teamAbout({ name, shortName: content.shortName ?? undefined }, say, sameAs)
        : {
            "@type": profile.kind === "ORGANIZATION" ? "Organization" : "Person",
            name,
            ...(profile.kind === "PERSON" ? { jobTitle: kind } : {}),
            ...(sameAs.length ? { sameAs } : {}),
          },
  }
}
