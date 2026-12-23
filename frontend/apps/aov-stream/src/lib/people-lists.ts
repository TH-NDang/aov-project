import type { CommunityProfile, CompetitionParticipant, PersonRole } from "@aov/community-contracts"

type Kind = CompetitionParticipant["kind"]

/** The three lists of who takes part in competitions, each at an address of its own. */
export const PEOPLE_LISTS: readonly { kind: Kind; path: string; name: readonly [string, string] }[] = [
  { kind: "TEAM", path: "/teams", name: ["Đội tuyển", "Teams"] },
  { kind: "PLAYER", path: "/players", name: ["Tuyển thủ", "Players"] },
  { kind: "PERSON", path: "/people", name: ["Nhân sự", "Staff"] },
]
export const peopleListPath = (kind: Kind) => PEOPLE_LISTS.find((list) => list.kind === kind)!.path

/** The creators' YouTube channels, the fourth list of the scene's people. */
export const CREATORS_PATH = "/creators"

/** The scene's people as one main place: the creators first, then the three lists of competitions. */
export const PEOPLE_PLACE: readonly { path: string; name: readonly [string, string] }[] = [
  { path: CREATORS_PATH, name: ["Nhà sáng tạo", "Creators"] },
  ...PEOPLE_LISTS,
]
export const PEOPLE_PLACE_NAME = ["Cộng đồng", "Community"] as const
/** Whether an address is one of the place's lists or a page of their teams, players and staff. */
export const inPeoplePlace = (path: string) => /^\/(teams|players|people|creators)(\/|$)/.test(path)

const LAST_LIST = "aov-stream:people-list"

/** The list of the place the reader opened last, so the main place opens where they left it; creators at first. */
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
  if (profile.kind === "TEAM" || profile.kind === "PLAYER") return peopleListPath(profile.kind)
  if (profile.kind === "PERSON") return pageRoleOf(profile) === "CREATOR" ? CREATORS_PATH : peopleListPath("PERSON")
  if (profile.kind === "CIRCUIT") return "/competitions"
  return FEED_PAGES_PATH
}

/**
 * Where an address of the old Explore page (or of the directory before it) leads now: a search opens the bar's
 * search with its words (`search`), a kind of team, player or staff its list, creators theirs, and the rest the pages
 * to follow.
 */
export function exploreTarget(params: URLSearchParams): { to: string; search?: string } {
  const q = params.get("q")?.trim() || ""
  const creators = params.get("kind") === "PERSON" && params.get("personRole") === "CREATOR"
  const people = creators ? { path: CREATORS_PATH } : PEOPLE_LISTS.find((list) => list.kind === params.get("kind"))
  if (people) {
    const kept = new URLSearchParams()
    const name = q || params.get("name")
    if (name) kept.set("name", name)
    if (params.get("region")) kept.set("region", params.get("region")!)
    return { to: kept.size ? `${people.path}?${kept}` : people.path }
  }
  if (q) return { to: "/", search: q }
  return { to: FEED_PAGES_PATH }
}
