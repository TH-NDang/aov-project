import type { CommunityProfile, PersonRole } from "@aov/community-contracts"

/** Who plays competitions now, a part of the tournaments: the map of the teams' lands, then each team with its people. */
export const TEAMS_PATH = "/teams"
export const TEAMS_NAME = ["Đội tuyển", "Teams"] as const

/**
 * What there is to see and whom to follow: broadcasts, videos, posts and the channels behind them. It is the first page
 * of the site.
 */
export const EXPLORE_NAME = ["Khám phá", "Explore"] as const

/** Every channel to follow, a page of Explore: the official ones of each region, the creators' and the players'. */
export const CHANNELS_PATH = "/channels"
export const CHANNELS_NAME = ["Tất cả kênh", "All channels"] as const

/** Whose channels the list may be narrowed to, as its address names them (`?of=players`). */
export const CHANNEL_SIDES = ["creators", "players"] as const
export type ChannelSide = (typeof CHANNEL_SIDES)[number]
export const channelsPathOf = (kind: "PERSON" | "PLAYER") =>
  `${CHANNELS_PATH}?of=${kind === "PLAYER" ? "players" : "creators"}`

/** Whether an address belongs to the tournaments: their matches and games, and the teams with their people. */
export const inTournamentPlace = (path: string) =>
  /^\/(competitions|matches|games|teams|players|people)(\/|$)/.test(path)

/**
 * The role a person's page is best known by, a role in competitions before content creation; none for other pages.
 */
export const pageRoleOf = (profile: { kind: string; content?: { personRoles?: PersonRole[] | null } | null }) => {
  if (profile.kind !== "PERSON") return null
  const roles = profile.content?.personRoles ?? []
  return roles.find((role) => role !== "CREATOR") ?? roles[0] ?? null
}

/** What the feed's rows of broadcasts and of the official channels lead to: all of each, with room for it. */
export const LIVE_PATH = "/live"
export const OFFICIAL_PATH = "/official"

/**
 * Whether an address belongs to Explore: its posts and their members, its videos, and the channels; a page says once it
 * is read when it is listed elsewhere.
 */
export const inExplorePlace = (path: string) =>
  path === "/" || /^\/(posts|members|videos|shorts|live|official|channels|pages)(\/|$)/.test(path)

/**
 * Where a page's kind is listed: teams, players, competition staff and circuits under Tournaments, creators and
 * organizations with the channels.
 */
export function profileListPath(profile: Pick<CommunityProfile, "kind" | "content">) {
  if (profile.kind === "PERSON" && pageRoleOf(profile) === "CREATOR") return CHANNELS_PATH
  if (profile.kind === "TEAM" || profile.kind === "PLAYER" || profile.kind === "PERSON") return TEAMS_PATH
  if (profile.kind === "CIRCUIT") return "/competitions"
  return CHANNELS_PATH
}

/** Where an old address leads now, and the words the bar's search opens with there. */
export type OldAddress = { to: string; search?: string }

/**
 * The lists of players and of staff are gone, since each stands with their team: an address of one opens the teams of
 * its region, and a name it looked for is searched for in the bar, which finds the players of old teams too.
 */
export function oldPeopleTarget(params: URLSearchParams): OldAddress {
  const region = params.get("region")
  const search = (params.get("q") || params.get("name") || "").trim()
  return { to: region ? `${TEAMS_PATH}?region=${encodeURIComponent(region)}` : TEAMS_PATH, ...(search && { search }) }
}

/** The list of creators is part of the channels now; the name it was narrowed to stays. */
export function oldCreatorsTarget(params: URLSearchParams): OldAddress {
  const name = params.get("name")
  return { to: name ? `${CHANNELS_PATH}?${new URLSearchParams({ name })}` : CHANNELS_PATH }
}

/**
 * Where an address of the old Explore page (or of the directory before it) leads now: a search opens the bar's
 * search with its words, a kind of team, player or staff the teams, any other kind the channels, and the page itself
 * the Explore of today.
 */
export function exploreTarget(params: URLSearchParams): OldAddress {
  const kind = params.get("kind")
  const q = params.get("q")?.trim() || ""
  if (kind === "PERSON" && params.get("personRole") === "CREATOR") {
    const name = q || params.get("name")
    return { to: name ? `${CHANNELS_PATH}?${new URLSearchParams({ name })}` : CHANNELS_PATH }
  }
  if (kind === "TEAM" || kind === "PLAYER" || kind === "PERSON") return oldPeopleTarget(params)
  if (q) return { to: "/", search: q }
  return { to: kind ? CHANNELS_PATH : "/" }
}

/** The directory of every page is gone too: without a kind or a search it was the way to the channels. */
export const oldPagesTarget = (params: URLSearchParams): OldAddress =>
  params.get("kind") || params.get("q") ? exploreTarget(params) : { to: CHANNELS_PATH }
