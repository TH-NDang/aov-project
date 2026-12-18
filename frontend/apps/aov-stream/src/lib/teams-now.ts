import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import type { CompetitionParticipant, CompetitionView } from "@aov/community-contracts"
import { competitionStatus } from "./competition-model"
import { teamEnds } from "./podium"
import { competitionCatalogQuery } from "./tournament-api"

/** Where a team stands in a competition under way: still in it, or put out of it already. */
export type TeamNow = { view: CompetitionView; still: boolean }

/**
 * The teams of the competitions under way, each with the one it plays in, a team still in one before a team one has
 * put out. A team the competition has not put out is still in, however far its results have been written.
 */
export function teamsNow(views: readonly CompetitionView[], now = Date.now()): Map<string, TeamNow> {
  const teams = new Map<string, TeamNow>()
  for (const view of views) {
    if (competitionStatus(view.content, now) !== "ONGOING") continue
    const ends = teamEnds(view, now)
    for (const id of Object.keys(view.content.teams)) {
      const still = ends.get(id)?.ends !== "out"
      const known = teams.get(id)
      if (!known || (still && !known.still)) teams.set(id, { view, still })
    }
  }
  return teams
}

/**
 * The teams of the competitions under way, read from the list of competitions; `ready` once that list has answered or
 * failed, so a list ordered by it does not jump when it comes.
 */
export function useTeamsNow() {
  const catalog = useQuery(competitionCatalogQuery)
  const teams = useMemo(() => teamsNow(catalog.data ?? []), [catalog.data])
  return { teams, ready: !catalog.isPending }
}

/** A part of a list of the scene's people: the members of one team, or the people of one role with no team. */
export type PeopleGroup = {
  key: string
  team: CompetitionParticipant["team"] | null
  role: CompetitionParticipant["roles"][number] | null
  now: TeamNow | undefined
  items: CompetitionParticipant[]
}

/**
 * Players or staff by the team they last played or worked for, the teams nearest to now first: those still in a
 * competition under way, then those it put out, then the others by when they were last seen (the list's own order).
 * Staff with no team go by their role after the teams, and players with no team come last.
 */
export function peopleGroups(items: readonly CompetitionParticipant[], now: Map<string, TeamNow>): PeopleGroup[] {
  const groups = new Map<string, PeopleGroup>()
  for (const item of items) {
    const role = item.team ? null : (item.roles[0] ?? null)
    const key = item.team ? `team:${item.team.id}` : role ? `role:${role}` : "none"
    const group = groups.get(key) ?? {
      key,
      team: item.team ?? null,
      role,
      now: item.team ? now.get(item.team.id) : undefined,
      items: [],
    }
    group.items.push(item)
    groups.set(key, group)
  }
  const tier = (group: PeopleGroup) => (group.team ? (group.now ? (group.now.still ? 0 : 1) : 2) : group.role ? 3 : 4)
  // A stable sort keeps the list's own order, the latest seen first, within a tier.
  return [...groups.values()].sort((a, b) => tier(a) - tier(b))
}

/** The teams of a list in sections: those still in each competition under way, those it put out, then the others. */
export function teamSections(items: readonly CompetitionParticipant[], now: Map<string, TeamNow>) {
  const sections = new Map<
    string,
    { key: string; view: CompetitionView | null; still: boolean; items: CompetitionParticipant[] }
  >()
  for (const item of items) {
    const at = now.get(item.id)
    const key = at ? `${at.still ? "still" : "out"}:${at.view.id}` : "rest"
    const section = sections.get(key) ?? { key, view: at?.view ?? null, still: !!at?.still, items: [] }
    section.items.push(item)
    sections.set(key, section)
  }
  const tier = (section: { view: CompetitionView | null; still: boolean }) =>
    section.view ? (section.still ? 0 : 1) : 2
  return [...sections.values()].sort((a, b) => tier(a) - tier(b))
}
