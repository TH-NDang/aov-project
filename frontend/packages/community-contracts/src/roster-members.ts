import type { ProfileMember } from "./pages"

/**
 * Whether a member of a team's roster plays: one with a lane, or in the lineup or on the bench. The staff, and a former
 * member without a lane, may not; their names are not written like a player's.
 */
export const playsInRoster = (member: Pick<ProfileMember, "lane" | "standing">) =>
  member.standing !== "STAFF" && (!!member.lane || member.standing === "ACTIVE" || member.standing === "SUBSTITUTE")
