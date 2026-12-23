import { useEffect } from "react"
import { Link, useSearchParams } from "react-router"
import { CircleCheck } from "lucide-react"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { CircuitMarkTile } from "@/components/circuit-mark-tile"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { SearchField } from "@/components/search-field"
import { Monogram } from "@/features/esports/components/primitives"
import { initials } from "@/features/esports/model/game-view"
import { useListSteps } from "@/hooks/use-list-steps"
import { ProfileCountry } from "../components/profile-country"
import { openRow, type ProfilePart, type ProfileRow } from "../model/profile-lists"
import { ProfileChoices, ProfileMoreFilters } from "./profile-filters"
import type { ProfileListing } from "./profile-listing"
import type { ProfileFilterState } from "./use-profile-filters"
import "./profile-list.css"

const SEARCHES: Record<ProfilePart, string> = {
  teams: "Tên đội, tên viết tắt",
  people: "Tên, tên thật, biệt danh cũ",
  units: "Tên đơn vị",
}

/** The profiles of one part, found by name, by what they are or by what they still lack. */
export function ProfileList({
  part,
  actorKey,
  listing,
  filters,
  search,
  onSearch,
  q,
  current,
  beside,
}: {
  part: ProfilePart
  actorKey: string
  listing: ProfileListing
  filters: ProfileFilterState
  search: string
  onSearch: (search: string) => void
  /** The search the list answers, a moment behind the typing. */
  q: string
  /** The key of the row being read. */
  current?: string
  /** The profile stands next to the list, so moving along the list opens each one in passing. */
  beside: boolean
}) {
  const [params] = useSearchParams()
  const { list, step, linkOf } = useListSteps<HTMLDivElement>(beside && !!current)
  // The open profile stays in sight, also when a link opened it or the list was narrowed around it.
  useEffect(() => {
    if (current) linkOf(current)?.scrollIntoView?.({ block: "nearest" })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `linkOf` only reads the list as it stands.
  }, [current])

  const { groups, more, pending, error, retry } = listing
  const none = !groups.some((group) => group.rows.length) && !more?.hasNextPage && !more?.isFetching
  const addressOf = (row: ProfileRow) => {
    const next = new URLSearchParams(params)
    next.delete("tab")
    for (const [key, value] of Object.entries(openRow(row)))
      if (value) next.set(key, value)
      else next.delete(key)
    return next.toString()
  }
  return (
    <>
      <div className="pfl-lead">
        <div className="flex items-center gap-2">
          <SearchField
            className="flex-1"
            label="Tìm hồ sơ"
            placeholder={SEARCHES[part]}
            shortcut
            value={search}
            onChange={onSearch}
            onKeyDown={(event) => event.key === "ArrowDown" && step(event)}
          />
          <ProfileMoreFilters part={part} actorKey={actorKey} q={q} filters={filters} />
        </div>
        <ProfileChoices part={part} actorKey={actorKey} q={q} filters={filters} />
      </div>
      {error ? (
        <ErrorState className="pfl-state" message="Chưa tải được danh sách." onRetry={retry} />
      ) : pending ? (
        <LoadingState className="pfl-state" />
      ) : (
        none && <EmptyState className="pfl-state">Không tìm thấy hồ sơ nào</EmptyState>
      )}
      <div ref={list} onKeyDown={step}>
        {groups.map((group) => (
          <section key={group.title ?? ""} aria-label={group.title}>
            {group.title && <h2 className="pfl-title type-meta">{group.title}</h2>}
            <ul className="pfl-rows">
              {group.rows.map((row) => (
                <li key={row.key}>
                  <Link
                    to={{ search: addressOf(row) }}
                    replace={beside}
                    state={{ fromList: !beside }}
                    data-entry={row.key}
                    aria-current={row.key === current ? "page" : undefined}
                    className="pfl-row"
                  >
                    <Face row={row} />
                    <span className="min-w-0 flex-1">
                      <span className="type-label block truncate">{row.name}</span>
                      <span className="type-meta block truncate">{row.note}</span>
                    </span>
                    {row.published && (
                      <CircleCheck
                        role="img"
                        aria-label="Đã xuất bản"
                        className="size-4 shrink-0 text-muted-foreground"
                      >
                        <title>Đã xuất bản</title>
                      </CircleCheck>
                    )}
                    {row.country && <ProfileCountry country={row.country} still />}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {more && !pending && <InfiniteScroll query={more} label="Đang tải thêm hồ sơ" />}
      </div>
    </>
  )
}

function Face({ row }: { row: ProfileRow }) {
  if (row.mark) return <CircuitMarkTile mark={row.mark} className="size-9 rounded-md border" />
  return (
    <span aria-hidden className="flex">
      <Monogram
        url={row.logoUrl}
        darkUrl={row.logoDarkUrl}
        label={row.name}
        text={(row.shortName || initials(row.name)).slice(0, 3)}
        size={36}
        className="rounded-md"
      />
    </span>
  )
}
