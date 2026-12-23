import { useEffect, useMemo } from "react"
import { useLocation, useSearchParams } from "react-router"
import { useInfiniteQuery } from "@tanstack/react-query"
import { personRoleLabels, type PersonRole } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { foldSearchText } from "@aov/ui/lib/search-text"
import { personRoleEnglish, regionName } from "../../../components/community-ui"
import { PeopleKinds } from "../../../components/people-kinds"
import { RegionMark } from "../../../components/region-mark"
import { StreamHead } from "../../../components/stream-head"
import { StreamShell } from "../../../components/stream-shell"
import { useStreamLocale } from "../../../components/stream-locale"
import { PEOPLE_LISTS } from "../../../lib/people-lists"
import { peopleGroups, teamSections, useTeamsNow } from "../../../lib/teams-now"
import { participantsQuery } from "../../../lib/tournament-api"
import { GroupHead, PeopleSections, TeamSectionHead, type PeopleSection } from "../components/people-sections"
import { STREAM_SITE_NAME } from "../../../lib/stream-head"
import "./people-page.css"

/** Cards revealed at a time: whole rows at every column count the grid takes. */
const STEP = 48
const NO_REGION = "none"

/**
 * Every team, player or staff member of the published competitions, nearest to now first. Players and staff stand
 * under the team they last played or worked for, and teams in sections: those still in a competition under way lead,
 * then those it put out, then the others as they were last seen. The list is read whole (a few hundred names), so its
 * regions and, for staff, its roles are counted here and narrow it at once, as does the bar's field, which searches
 * this list while it is open. Region, role and name live in the URL.
 */
export function PeoplePage() {
  const { text, languageTag } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const { pathname } = useLocation()
  const list = PEOPLE_LISTS.find((entry) => entry.path === pathname) ?? PEOPLE_LISTS[0]!
  const { kind } = list
  const [params, setParams] = useSearchParams()
  const region = params.get("region") || ""
  const role = (params.get("role") || "") as PersonRole | ""
  const name = params.get("name") || ""
  const query = useInfiniteQuery({ ...participantsQuery(kind, "", 100), staleTime: 5 * 60_000 })
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = query
  useEffect(() => {
    if (hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage({ cancelRefetch: false })
  }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage])
  const items = useMemo(() => query.data?.pages.flatMap((page) => page.items) ?? [], [query.data])
  const total = query.data?.pages[0]?.totalElements
  const complete = !!query.data && !hasNextPage

  const regions = useMemo(() => countBy(items, (item) => item.country || NO_REGION), [items])
  const roles = useMemo(
    () =>
      kind === "PERSON"
        ? countBy(
            items.flatMap((item) => item.roles),
            String,
          )
        : [],
    [items, kind],
  )
  const needle = foldSearchText(name.trim())
  const rows = useMemo(
    () =>
      items.filter(
        (item) =>
          (!region || (item.country || NO_REGION) === region) &&
          (!role || item.roles.includes(role)) &&
          (!needle || [item.name, item.shortName].some((value) => value && foldSearchText(value).includes(needle))),
      ),
    [items, region, role, needle],
  )
  const now = useTeamsNow()
  const sections = useMemo<PeopleSection[]>(
    () =>
      kind === "TEAM"
        ? teamSections(rows, now.teams).map((section) => ({
            key: section.key,
            head: <TeamSectionHead view={section.view} still={section.still} count={section.items.length} />,
            items: section.items,
          }))
        : peopleGroups(rows, now.teams).map((group) => ({
            key: group.key,
            head: <GroupHead group={group} kind={kind} />,
            items: group.items,
          })),
    [kind, rows, now.teams],
  )
  const ordered = useMemo(() => sections.flatMap((section) => section.items), [sections])
  const revealed = useRevealedRows(ordered, `${kind}|${region}|${role}|${needle}`, STEP)
  const set = (key: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )
  const title = text(...list.name)
  return (
    <StreamShell
      search={{
        value: name,
        onChange: (value) => set("name", value),
        label: text(`Tìm ${list.name[0].toLowerCase()}`, `Search ${list.name[1].toLowerCase()}`),
        placeholder: text(`Tìm ${list.name[0].toLowerCase()}…`, `Search ${list.name[1].toLowerCase()}…`),
      }}
    >
      <StreamHead
        title={`${title} — ${STREAM_SITE_NAME}`}
        description={text(
          `${list.name[0]} các giải đấu Liên Quân Mobile trên ${STREAM_SITE_NAME}.`,
          `${list.name[1]} of Arena of Valor tournaments on ${STREAM_SITE_NAME}.`,
        )}
      />
      <div className="cp-container pp-page">
        <header className="pp-head">
          <PeopleKinds path={list.path} total={total} />
          {complete && regions.length > 1 && (
            <div className="hub-pills pp-chips" role="group" aria-label={text("Khu vực", "Region")}>
              <button type="button" aria-pressed={!region} onClick={() => set("region", "")}>
                {text("Mọi khu vực", "All regions")}
                {compact && <small>{items.length.toLocaleString(languageTag)}</small>}
              </button>
              {regions.map(({ key, count }) => (
                <button key={key} type="button" aria-pressed={region === key} onClick={() => set("region", key)}>
                  {key !== NO_REGION && <RegionMark code={key} size={16} />}
                  {key === NO_REGION ? text("Chưa ghi", "Unknown") : regionName(key, languageTag)}
                  <small>{count.toLocaleString(languageTag)}</small>
                </button>
              ))}
            </div>
          )}
          {complete && roles.length > 1 && (
            <div className="hub-pills pp-chips" role="group" aria-label={text("Vai trò", "Role")}>
              <button type="button" aria-pressed={!role} onClick={() => set("role", "")}>
                {text("Mọi vai trò", "All roles")}
              </button>
              {roles.map(({ key, count }) => (
                <button key={key} type="button" aria-pressed={role === key} onClick={() => set("role", key)}>
                  {text(personRoleLabels[key as PersonRole], personRoleEnglish[key as PersonRole])}
                  <small>{count.toLocaleString(languageTag)}</small>
                </button>
              ))}
            </div>
          )}
        </header>
        {query.isPending || !now.ready ? (
          <div
            className="hub-skeleton-rows"
            role="status"
            aria-label={text("Đang tải danh sách", "Loading the list")}
          />
        ) : query.isLoadingError ? (
          <div className="hub-state" role="alert">
            <h2>{text("Chưa tải được danh sách", "The list could not be loaded")}</h2>
            <button type="button" className="cp-button" onClick={() => void query.refetch()}>
              {text("Thử lại", "Retry")}
            </button>
          </div>
        ) : !rows.length && complete ? (
          <div className="hub-state">
            <h2>{text("Không có ai khớp bộ lọc", "Nobody matches the filters")}</h2>
            <button type="button" className="cp-button" onClick={() => setParams({}, { replace: true })}>
              {text("Xóa bộ lọc", "Clear filters")}
            </button>
          </div>
        ) : (
          <PeopleSections sections={sections} shown={revealed.rows.length} inTeam={kind !== "TEAM"} />
        )}
        <InfiniteScroll
          query={revealed.loader}
          label={text("Đang tải thêm", "Loading more")}
          retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
        />
      </div>
    </StreamShell>
  )
}

/** How many of a list carry each value, the most first. */
function countBy<T>(items: readonly T[], keyOf: (item: T) => string) {
  const counts = new Map<string, number>()
  for (const item of items) counts.set(keyOf(item), (counts.get(keyOf(item)) || 0) + 1)
  // What no record says comes last, however many it holds.
  return [...counts]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => Number(a.key === NO_REGION) - Number(b.key === NO_REGION) || b.count - a.count)
}
