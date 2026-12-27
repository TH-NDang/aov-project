import type { CommunityProfile, PersonRole } from "@aov/community-contracts"

/** Who plays competitions now: the teams with their players and staff, in one list. */
export const TEAMS_PATH = "/teams"

/** The channels to follow: the official ones of each region, then the creators'. */
export const CHANNELS_PATH = "/channels"

/** The land of each team on a map of its country, as large as its influence. */
export const TEAM_MAP_PATH = "/team-map"

/** The scene as one main place: the channels that publish about the game, who plays it, and where each team stands. */
export const PEOPLE_PLACE: readonly { path: string; name: readonly [string, string] }[] = [
  { path: CHANNELS_PATH, name: ["Kênh", "Channels"] },
  { path: TEAMS_PATH, name: ["Đội và tuyển thủ", "Teams and players"] },
  { path: TEAM_MAP_PATH, name: ["Bản đồ đội tuyển", "Team map"] },
]
export const PEOPLE_PLACE_NAME = ["Cộng đồng", "Community"] as const
/** Whether an address is one of the place's lists or a page they lead to; a circuit's says so once it is read. */
export const inPeoplePlace = (path: string) => /^\/(channels|pages|teams|players|people|team-map)(\/|$)/.test(path)

const LAST_LIST = "aov-stream:people-list"

/** The list of the place the reader opened last, so the main place opens where they left it; the channels at first. */
export function lastPeopleList() {
  try {
    const kept = localStorage.getItem(LAST_LIST)
    if (kept && PEOPLE_PLACE.some((list) => list.path === kept)) return kept
  } catch {
    // Storage may be closed to the page; the first list is then the start.
  }
  return PEOPLE_PLACE[0]!.path
}
export function keepPeopleList(path: string) {
  try {
    localStorage.setItem(LAST_LIST, path)
  } catch {
    // Nothing is kept where storage is closed.
  }
}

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

/** Whether an address belongs to the feed: its posts and their members, and its videos. */
export const inFeedPlace = (path: string) =>
  path === "/" || /^\/(posts|members|videos|shorts|live|official)(\/|$)/.test(path)

/**
 * Where a page's kind is listed: teams, players, competition staff and creators in the place of the scene's people,
 * circuits under Tournaments and organizations with the channels.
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

/** The list of creators is part of the channels now; what it was narrowed to stays. */
export const oldCreatorsTarget = (params: URLSearchParams): OldAddress => ({
  to: params.size ? `${CHANNELS_PATH}?${params}` : CHANNELS_PATH,
})

/**
 * Where an address of the old Explore page (or of the directory before it) leads now: a search opens the bar's
 * search with its words, a kind of team, player or staff the teams, creators theirs, and the rest the channels.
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
  return { to: CHANNELS_PATH }
}
