import { isCommunityProfile, type CommunityProfile } from "@aov/community-contracts/pages"

/**
 * Why a name carries the official mark: it is a channel the game's publisher or an organizer runs itself, or a page
 * whose representative is verified.
 */
export type Official = "CHANNEL" | "PAGE"

/** The official mark of a page: an organization with a channel of its own, or a page its representative runs. */
export function officialOf({
  kind,
  represented,
  content,
}: Pick<CommunityProfile, "kind" | "represented" | "content">): Official | null {
  if (kind === "ORGANIZATION" && content?.links?.some((link) => link.official)) return "CHANNEL"
  return represented && isCommunityProfile(kind) ? "PAGE" : null
}
