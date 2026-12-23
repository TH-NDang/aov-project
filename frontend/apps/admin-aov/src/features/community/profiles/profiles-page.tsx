import { useEffect } from "react"
import { useQueries } from "@tanstack/react-query"
import { useLocation, useNavigate, useSearchParams } from "react-router"
import type { ProfileKind } from "@aov/community-contracts"
import { SplitPage, useSplit } from "@/components/split-page"
import { backFromState } from "@/features/competition/peek/peek-model"
import { AccessGate, type Access } from "@/features/esports/pages/esports-shell"
import { useUrlSearch } from "@/features/tournaments/components/use-url-search"
import { pageKeys } from "../api/page-api"
import { directoryApi } from "../directory/directory-api"
import { openRow, PART_PATHS, type ProfilePart } from "../model/profile-lists"
import { AddProfile } from "./add-profile"
import { ProfileList } from "./profile-list"
import { ProfilePane, RecordPane } from "./profile-pane"
import { usePeopleRows } from "./use-people-rows"
import { useProfileFilters } from "./use-profile-filters"
import { useTeamRows } from "./use-team-rows"
import { useUnitRows } from "./use-unit-rows"

const NAMES: Record<ProfilePart, string> = { teams: "đội", people: "người", units: "đơn vị" }

/** The teams, the people and the units behind the tournaments: a list of them beside the profile being worked on. */
export function ProfilesPage({ part }: { part: ProfilePart }) {
  return <AccessGate>{(access) => <Profiles key={part} part={part} access={access} />}</AccessGate>
}

function Profiles({ part, access }: { part: ProfilePart; access: Access }) {
  const { actorKey, canWrite } = access
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const { root, split, fits } = useSplit()
  const { search, setSearch, settled } = useUrlSearch()
  const q = settled.trim()
  const filters = useProfileFilters()
  const listings = {
    teams: useTeamRows(actorKey, q, filters, part === "teams"),
    people: usePeopleRows(actorKey, q, filters, part === "people"),
    units: useUnitRows(actorKey, q, filters, part === "units"),
  }
  const listing = listings[part]
  const rows = listing.groups.flatMap((group) => group.rows)
  const open = params.get("open") ?? ""
  const record = part === "units" ? "" : (params.get("record") ?? "")
  const current = rows.find((row) => (open ? row.pageId === open : !!record && row.recordId === record))

  const show = (patch: Record<string, string>) =>
    setParams(
      (now) => {
        const next = new URLSearchParams(now)
        for (const [key, value] of Object.entries(patch))
          if (value) next.set(key, value)
          else next.delete(key)
        return next
      },
      { replace: true, state },
    )

  // Beside the list there is always a profile to read: the first one, until another is chosen.
  const first = rows[0]
  const firstKey = first?.key
  useEffect(() => {
    if (first && !open && !record && fits()) show(openRow(first))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `first` and `show` are new on every render.
  }, [firstKey, open, record, fits])

  const close = () => show({ open: "", record: "", tab: "" })
  const back = () => ((state as { fromList?: boolean } | null)?.fromList ? void navigate(-1) : close())
  const tab = params.get("tab")
  return (
    <SplitPage
      root={root}
      split={split}
      title="Đội và tuyển thủ"
      within={PART_PATHS[part]}
      counts={useCounts(actorKey)}
      actions={
        canWrite && (
          <div className="ml-auto">
            <AddProfile part={part} onCreated={(page) => show({ open: page.id, record: "", tab: "" })} />
          </div>
        )
      }
      listLabel={`Danh sách ${NAMES[part]}`}
      list={
        <ProfileList
          part={part}
          actorKey={actorKey}
          listing={listing}
          filters={filters}
          search={search}
          onSearch={setSearch}
          q={q}
          current={current?.key}
          beside={split}
        />
      }
      open={!!open || !!record}
    >
      {open ? (
        <ProfilePane
          pageId={open}
          access={access}
          back={backFromState(state)}
          part={tab === "roster" || tab === "tournaments" ? tab : undefined}
          onBack={back}
          onGone={close}
        />
      ) : (
        record && (
          <RecordPane
            key={record}
            kind={part === "teams" ? "TEAM" : "PLAYER"}
            recordId={record}
            access={access}
            onFound={(page) => show({ open: page.id, record: "" })}
          />
        )
      )}
    </SplitPage>
  )
}

const KINDS: Record<ProfilePart, ProfileKind[]> = {
  teams: ["TEAM"],
  people: ["PLAYER", "PERSON"],
  units: ["ORGANIZATION", "CIRCUIT"],
}

/** How many profiles each part holds, by its address, for the tabs. */
function useCounts(actorKey: string) {
  const kinds = Object.values(KINDS).flat()
  const totals = useQueries({
    queries: kinds.map((kind) => ({
      queryKey: pageKeys.directory.count(actorKey, kind),
      queryFn: ({ signal }: { signal: AbortSignal }) => directoryApi.profiles({ kind, size: 1 }, signal),
      staleTime: 60_000,
    })),
  })
  const of = (kind: ProfileKind) => totals[kinds.indexOf(kind)]?.data?.totalElements
  return Object.fromEntries(
    (Object.keys(KINDS) as ProfilePart[]).map((part) => {
      const counts = KINDS[part].map(of)
      return [
        PART_PATHS[part],
        counts.every((count) => count !== undefined) ? counts.reduce((a, b) => a! + b!, 0) : undefined,
      ]
    }),
  )
}
