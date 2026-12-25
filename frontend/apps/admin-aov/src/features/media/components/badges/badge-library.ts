import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { backendRequest } from "@/app/auth/session"
import { matchesQuery } from "@/lib/text"
import {
  badgeGroupKeys,
  badgeGroupLabel,
  createSkinBadgeGroupsApi,
  type BadgeGroup,
} from "../../api/skin-badge-groups-api"
import { badgeKeys, createSkinBadgesApi, type SkinBadgeRecord } from "../../api/skin-badges-api"

const badgesApi = createSkinBadgesApi(backendRequest)
const groupsApi = createSkinBadgeGroupsApi(backendRequest)

export interface GroupOfBadges {
  /** None for the badges that are in no group yet. */
  group: BadgeGroup | null
  name: string
  badges: SkinBadgeRecord[]
}

/** The badges by the group they are in, in the order of the groups. */
export function groupBadges(groups: readonly BadgeGroup[], badges: readonly SkinBadgeRecord[], query: string) {
  const named = groups.filter((group) => group.id).map((group) => ({ group, name: badgeGroupLabel(group) }))
  const known = new Set(named.map(({ group }) => group.id))
  const loose = badges.filter((badge) => !badge.groupId || !known.has(badge.groupId))
  return [
    ...named.map(({ group, name }): GroupOfBadges => ({
      group,
      name,
      badges: badges.filter((badge) => badge.groupId === group.id),
    })),
    { group: null, name: "Chưa phân nhóm", badges: loose },
  ]
    .map((own) => ({
      ...own,
      badges: matchesQuery(query, own.name)
        ? own.badges
        : own.badges.filter(({ code, displayName, translations }) =>
            matchesQuery(query, code, displayName, ...translations.map((text) => text.displayName)),
          ),
    }))
    .filter((own) => own.badges.length || (own.group && !query.trim()))
}

export function useBadgeLibrary(rulesetId: string, locale: string, query: string) {
  const badges = useQuery({
    queryKey: badgeKeys.library(rulesetId, locale),
    queryFn: ({ signal }) => badgesApi.allBadges(rulesetId, locale, signal),
    enabled: !!rulesetId,
    staleTime: 60_000,
  })
  const groups = useQuery({
    queryKey: badgeGroupKeys.all(locale),
    queryFn: async ({ signal }) => {
      const all: BadgeGroup[] = []
      for (let page: number | undefined = 0; page !== undefined;) {
        const answer = await groupsApi.groups(locale, "", page, signal)
        all.push(...answer.items)
        page = nextPageOf(answer)
      }
      return all
    },
    staleTime: 60_000,
  })
  const listed = useMemo(
    () => groupBadges(groups.data ?? [], badges.data ?? [], query),
    [groups.data, badges.data, query],
  )
  return { badges, groups, listed }
}
