import type { CommunityProfile, PersonRole } from "@aov/community-contracts"

/** Who plays competitions now: the teams with their players and staff, in one list. */
export const TEAMS_PATH = "/teams"

/** The creators' YouTube channels. */
export const CREATORS_PATH = "/creators"

/** The scene's people as one main place: who plays, and who makes videos of the game. */
export const PEOPLE_PLACE: readonly { path: string; name: readonly [string, string] }[] = [
  { path: TEAMS_PATH, name: ["Đội và tuyển thủ", "Teams and players"] },
  { path: CREATORS_PATH, name: ["Nhà sáng tạo", "Creators"] },
]
export const PEOPLE_PLACE_NAME = ["Cộng đồng", "Community"] as const
/** Whether an address is one of the place's lists or the page of a team, a player or a member of staff. */
export const inPeoplePlace = (path: string) => /^\/(teams|players|people|creators)(\/|$)/.test(path)

const LAST_LIST = "aov-stream:people-list"

/** The list of the place the reader opened last, so the main place opens where they left it; the teams at first. */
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

/** Whether an address belongs to the feed: the pages it comes from, their posts and members, and its videos. */
export const inFeedPlace = (path: string) => path === "/" || /^\/(pages|posts|members|videos|shorts)(\/|$)/.test(path)

/** The list of pages to follow, under the feed: organizations and circuits. */
export const FEED_PAGES_PATH = "/pages"

/**
 * Where a page's kind is listed: teams, players, competition staff and creators in the place of the scene's people,
 * circuits under Tournaments and organizations on the list of pages to follow.
 */
export function profileListPath(profile: Pick<CommunityProfile, "kind" | "content">) {
  if (profile.kind === "PERSON" && pageRoleOf(profile) === "CREATOR") return CREATORS_PATH
  if (profile.kind === "TEAM" || profile.kind === "PLAYER" || profile.kind === "PERSON") return TEAMS_PATH
  if (profile.kind === "CIRCUIT") return "/competitions"
  return FEED_PAGES_PATH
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

/**
 * Where an address of the old Explore page (or of the directory before it) leads now: a search opens the bar's
 * search with its words, a kind of team, player or staff the teams, creators theirs, and the rest the pages to follow.
 */
export function exploreTarget(params: URLSearchParams): OldAddress {
  const kind = params.get("kind")
  const q = params.get("q")?.trim() || ""
  if (kind === "PERSON" && params.get("personRole") === "CREATOR") {
    const name = q || params.get("name")
    return { to: name ? `${CREATORS_PATH}?${new URLSearchParams({ name })}` : CREATORS_PATH }
  }
  if (kind === "TEAM" || kind === "PLAYER" || kind === "PERSON") return oldPeopleTarget(params)
  if (q) return { to: "/", search: q }
  return { to: FEED_PAGES_PATH }
}
