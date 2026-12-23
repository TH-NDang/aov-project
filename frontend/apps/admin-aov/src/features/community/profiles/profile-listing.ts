import type { ComponentProps } from "react"
import { personRoleLabels, type CommunityProfile } from "@aov/community-contracts"
import type { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { playerName } from "@aov/ui/lib/player-name"
import { activityLabel } from "@/features/tournaments/model/record-reason"
import type { ProfileGroup, ProfileRow } from "../model/profile-lists"

/** What a list shows, whichever records it was gathered from. */
export type ProfileListing = {
  groups: ProfileGroup[]
  /** Loads the rest as the reader nears the end; left out where everything was read at once. */
  more?: ComponentProps<typeof InfiniteScroll>["query"]
  pending: boolean
  error: unknown
  retry: () => void
}

/** A page as a row, for the lists that are read from the pages themselves. */
export function rowOfPage(page: CommunityProfile): ProfileRow {
  const { content, kind, lastActiveOn } = page
  const written = content?.name || page.code
  return {
    key: page.id,
    pageId: page.id,
    recordId: page.entityId ?? undefined,
    name: kind === "PLAYER" ? playerName(written) : written,
    note:
      kind === "PERSON"
        ? (content?.personRoles ?? []).map((role) => personRoleLabels[role]).join(", ") || "Chưa có vai trò"
        : activityLabel(lastActiveOn),
    country: content?.country,
    logoUrl: content?.avatarUrl,
    shortName: content?.shortName,
    published: page.published,
  }
}
