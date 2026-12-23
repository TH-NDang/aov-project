import {
  personnelGroupOf,
  personRoleLabels,
  type PersonRole,
  type PersonnelGroup,
  type ProfileKind,
} from "@aov/community-contracts"
import type { CircuitMarkId } from "@aov/ui/lib/circuit-marks"

/** The three lists of profiles: teams, everyone who plays or works, and the units behind the tournaments. */
export type ProfilePart = "teams" | "people" | "units"

export const PART_PATHS: Record<ProfilePart, string> = {
  teams: "/teams",
  people: "/players",
  units: "/organizations",
}

const PART_OF: Record<ProfileKind, ProfilePart> = {
  TEAM: "teams",
  PLAYER: "people",
  PERSON: "people",
  ORGANIZATION: "units",
  CIRCUIT: "units",
}

/** Where a profile is read: beside the list that holds its kind. `more` goes along, such as the part to show first. */
export function profilePath(kind: ProfileKind, pageId: string, more?: URLSearchParams) {
  const params = new URLSearchParams(more)
  params.set("open", pageId)
  return `${PART_PATHS[PART_OF[kind]]}?${params}`
}

type PeopleGroup = "PLAYER" | PersonnelGroup

export const PEOPLE_GROUPS: Record<PeopleGroup, string> = {
  PLAYER: "Tuyển thủ",
  COACHING: "Ban huấn luyện",
  BROADCAST: "Bình luận và dẫn",
  CREATOR: "Nhà sáng tạo",
}

/** The group a role in the address asks for; one exact role, which older links name, reads as its group. */
export function peopleGroupOf(role: string): PeopleGroup | "" {
  if (role in PEOPLE_GROUPS) return role as PeopleGroup
  return role in personRoleLabels ? personnelGroupOf(role as PersonRole) : ""
}

/** What a list can be narrowed to besides its search: the profiles that still lack something. */
export type ProfileGap = "logo" | "links" | "career"

export const PROFILE_GAPS: Record<ProfileGap, string> = {
  logo: "Thiếu logo",
  links: "Thiếu mạng xã hội",
  career: "Thiếu trạng thái",
}

export const GAPS_OF: Record<ProfilePart, readonly ProfileGap[]> = {
  teams: ["logo", "links"],
  people: ["career", "links"],
  units: ["logo", "links"],
}

/** One line of a list. A record from the tournaments may have no page yet, and is then opened by its own id. */
export type ProfileRow = {
  key: string
  pageId?: string
  recordId?: string
  name: string
  note: string
  country?: string | null
  logoUrl?: string | null
  logoDarkUrl?: string | null
  mark?: CircuitMarkId
  /** What stands in for a missing logo; two letters of the name without it. */
  shortName?: string | null
  published?: boolean
}

export type ProfileGroup = { title?: string; rows: ProfileRow[] }

/** The address that opens a row: its page once that is known, its record until then. */
export const openRow = (row: ProfileRow) => ({ open: row.pageId ?? "", record: row.pageId ? "" : (row.recordId ?? "") })
