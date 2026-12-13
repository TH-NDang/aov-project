import type { CommunityProfile, CompetitionParticipant, PersonRole } from "@aov/community-contracts"

type Kind = CompetitionParticipant["kind"]

/** The three lists of who takes part in competitions, each at an address of its own under Tournaments. */
export const PEOPLE_LISTS: readonly { kind: Kind; path: string; name: readonly [string, string] }[] = [
  { kind: "TEAM", path: "/teams", name: ["Đội tuyển", "Teams"] },
  { kind: "PLAYER", path: "/players", name: ["Tuyển thủ", "Players"] },
  { kind: "PERSON", path: "/people", name: ["Nhân sự", "Staff"] },
]
export const peopleListPath = (kind: Kind) => PEOPLE_LISTS.find((list) => list.kind === kind)!.path

/**
 * The role a person's page is best known by, a role in competitions before content creation; none for other pages.
 */
export const pageRoleOf = (profile: { kind: string; content?: { personRoles?: PersonRole[] | null } | null }) => {
  if (profile.kind !== "PERSON") return null
  const roles = profile.content?.personRoles ?? []
  return roles.find((role) => role !== "CREATOR") ?? roles[0] ?? null
}

/** The feed's tab of pages to follow: organizations, circuits and creators. */
export const FEED_PAGES_PATH = "/?tab=pages"

/**
 * Where a page's kind is listed: teams, players and competition staff under Tournaments, the others (organizations,
 * creators) on the feed's tab of pages.
 */
export function profileListPath(profile: Pick<CommunityProfile, "kind" | "content">) {
  if (profile.kind === "TEAM" || profile.kind === "PLAYER") return peopleListPath(profile.kind)
  if (profile.kind === "PERSON" && pageRoleOf(profile) !== "CREATOR") return peopleListPath("PERSON")
  if (profile.kind === "CIRCUIT") return "/competitions"
  return FEED_PAGES_PATH
}

/**
 * Where an address of the old Explore page (or of the directory before it) leads now: a search opens the bar's
 * search with its words (`search`), a kind of team, player or staff its list under Tournaments, and the rest the
 * pages to follow on the feed.
 */
export function exploreTarget(params: URLSearchParams): { to: string; search?: string } {
  const q = params.get("q")?.trim() || ""
  const people = PEOPLE_LISTS.find((list) => list.kind === params.get("kind"))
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
