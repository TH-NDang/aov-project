import { useSearchParams } from "react-router"
import type { CareerStatus, Lane } from "@aov/community-contracts"
import { useSearchPatch } from "@/hooks/use-search-param"
import { peopleGroupOf, type ProfileGap } from "../model/profile-lists"

/** How a list is narrowed and ordered, kept in the address so a link and a way back find it as it was. */
export function useProfileFilters() {
  const [params] = useSearchParams()
  const read = (name: string) => params.get(name) ?? ""
  return {
    group: peopleGroupOf(read("role")),
    kind: read("kind"),
    gap: read("show") as ProfileGap | "",
    country: read("country"),
    lane: read("lane") as Lane | "",
    status: read("status") as CareerStatus | "",
    sort: read("sort"),
    set: useSearchPatch(),
  }
}
export type ProfileFilterState = ReturnType<typeof useProfileFilters>
