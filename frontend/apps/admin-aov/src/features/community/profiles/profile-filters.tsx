import { keepPreviousData, useQuery } from "@tanstack/react-query"
import type { CareerStatus, Lane } from "@aov/community-contracts"
import { FilterPopover } from "@/components/filter-popover"
import { NativeSelect } from "@/components/native-select"
import { teamRegionName } from "@/features/tournaments/components/team-region"
import { CAREER_STATUSES } from "@/features/tournaments/components/tournament-metadata"
import { facetOptions, type FacetOption } from "@/features/tournaments/model/facet-options"
import { LANE_LABELS, LANE_ORDER } from "@/lib/lanes"
import { pageKeys } from "../api/page-api"
import { directoryApi } from "../directory/directory-api"
import { findProfileCountry } from "../model/profile-country-options"
import { GAPS_OF, PEOPLE_GROUPS, PROFILE_GAPS, type ProfileGap, type ProfilePart } from "../model/profile-lists"
import { PEOPLE_SORTS } from "./use-people-rows"
import type { ProfileFilterState } from "./use-profile-filters"
import { TEAM_SORTS } from "./use-team-rows"
import { UNIT_SORTS } from "./use-unit-rows"

const SORTS: Record<ProfilePart, Record<string, string>> = {
  teams: TEAM_SORTS,
  people: PEOPLE_SORTS,
  units: UNIT_SORTS,
}
const UNITS = { ORGANIZATION: "Tổ chức", CIRCUIT: "Hệ thống giải" }
const countryName = (code: string) => findProfileCountry(code)?.name ?? teamRegionName(code)

function Choice({
  label,
  every,
  value,
  options,
  onChange,
  hideLabel,
}: {
  label: string
  every?: string
  value: string
  options: readonly FacetOption[]
  onChange: (value: string) => void
  hideLabel?: boolean
}) {
  const select = (
    <NativeSelect
      aria-label={label}
      className="w-full truncate"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {every && <option value="">{every}</option>}
      {options.map(([option, name]) => (
        <option key={option} value={option}>
          {name}
        </option>
      ))}
    </NativeSelect>
  )
  if (hideLabel) return select
  return (
    <label className="grid gap-2">
      <span className="type-label">{label}</span>
      {select}
    </label>
  )
}

/** The two choices a list is worked by, next to each other under its search. */
export function ProfileChoices({
  part,
  actorKey,
  q,
  filters,
}: {
  part: ProfilePart
  actorKey: string
  q: string
  filters: ProfileFilterState
}) {
  const { country, group, kind, gap, set } = filters
  const facets = useTeamFacets(actorKey, q, part === "teams")
  const staff = part === "people" && !!group && group !== "PLAYER"
  const gaps = GAPS_OF[part].filter((name) => name !== "career" || !staff)
  return (
    <div className="pfl-choices">
      {part === "teams" ? (
        <Choice
          hideLabel
          label="Quốc gia"
          every="Mọi quốc gia"
          value={country}
          options={facetOptions(facets.data?.countries, country, countryName)}
          onChange={(value) => set({ country: value })}
        />
      ) : part === "people" ? (
        <Choice
          hideLabel
          label="Vai trò"
          every="Mọi vai trò"
          value={group}
          options={Object.entries(PEOPLE_GROUPS)}
          onChange={(value) =>
            set({
              role: value,
              // What only a player has would leave every other role empty.
              ...(value && value !== "PLAYER" && { lane: "", status: "", show: gap === "career" ? "" : gap }),
            })
          }
        />
      ) : (
        <Choice
          hideLabel
          label="Loại đơn vị"
          every="Mọi đơn vị"
          value={kind}
          options={Object.entries(UNITS)}
          onChange={(value) => set({ kind: value })}
        />
      )}
      <Choice
        hideLabel
        label="Còn thiếu gì"
        every="Đủ và thiếu"
        value={gap}
        options={gaps.map((name) => [name, PROFILE_GAPS[name]] as const)}
        onChange={(value) => set({ show: value as ProfileGap | "" })}
      />
    </div>
  )
}

/** The rest, behind one button: the order of the list, and what narrows the players. */
export function ProfileMoreFilters({
  part,
  actorKey,
  q,
  filters,
}: {
  part: ProfilePart
  actorKey: string
  q: string
  filters: ProfileFilterState
}) {
  const { country, group, lane, status, gap, sort, set } = filters
  const people = part === "people"
  const players = people && (!group || group === "PLAYER")
  const asked = { q, country, lane, status: gap === "career" ? ("UNKNOWN" as const) : status }
  const facets = useQuery({
    queryKey: pageKeys.directory.playerFacets(actorKey, asked),
    queryFn: ({ signal }) => directoryApi.playerFacets(asked, signal),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    enabled: players,
  })
  const [first] = Object.keys(SORTS[part])
  return (
    <FilterPopover
      label="Lọc và sắp xếp"
      align="end"
      count={[sort && sort !== first, people && country, players && lane, players && status].filter(Boolean).length}
      onClear={() => set({ sort: "", ...(people && { country: "", lane: "", status: "" }) })}
    >
      <Choice
        label="Sắp xếp"
        value={sort || first!}
        options={Object.entries(SORTS[part])}
        onChange={(value) => set({ sort: value === first ? "" : value })}
      />
      {players && (
        <>
          <Choice
            label="Vị trí"
            every="Mọi vị trí"
            value={lane}
            options={facetOptions(facets.data?.lanes, lane, (value) => LANE_LABELS[value as Lane].name, {
              order: LANE_ORDER,
            })}
            onChange={(value) => set({ lane: value })}
          />
          {gap !== "career" && (
            <Choice
              label="Trạng thái thi đấu"
              every="Mọi trạng thái"
              value={status}
              options={facetOptions(
                facets.data?.statuses,
                status,
                (value) => CAREER_STATUSES[value as CareerStatus] ?? value,
                { order: Object.keys(CAREER_STATUSES) },
              )}
              onChange={(value) => set({ status: value })}
            />
          )}
          <Choice
            label="Quốc gia"
            every="Mọi quốc gia"
            value={country}
            options={facetOptions(facets.data?.countries, country, countryName)}
            onChange={(value) => set({ country: value })}
          />
        </>
      )}
    </FilterPopover>
  )
}

const useTeamFacets = (actorKey: string, q: string, enabled: boolean) =>
  useQuery({
    queryKey: pageKeys.directory.teamFacets(actorKey, q),
    queryFn: ({ signal }) => directoryApi.teamFacets(q, signal),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    enabled,
  })
