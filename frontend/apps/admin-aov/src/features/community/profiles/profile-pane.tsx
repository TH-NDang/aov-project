import { useEffect, useRef } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Plus } from "lucide-react"
import { emptyProfile, type CommunityProfile, type PlayerContent, type TeamContent } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { playerName } from "@aov/ui/lib/player-name"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import type { BackLink } from "@/features/competition/peek/peek-model"
import type { Access } from "@/features/esports/pages/esports-shell"
import { tournamentApi, tournamentError, tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { pageApi, pageError, pageKeys } from "../api/page-api"
import { directoryApi } from "../directory/directory-api"
import { ProfileEntry } from "./profile-entry"

const RECORDS = { TEAM: "teams", PLAYER: "players" } as const

type Way = {
  access: Access
  back: BackLink | null
  part?: "roster" | "tournaments"
  onBack: () => void
  onGone: () => void
}

/** The profile opened from the list, with the tournament record of a team or a player read beside its page. */
export function ProfilePane({ pageId, access, ...way }: Way & { pageId: string }) {
  const { actorKey } = access
  const page = useQuery({
    queryKey: pageKeys.page(actorKey, pageId),
    queryFn: () => pageApi.read(pageId),
    refetchOnWindowFocus: false,
  })
  const kind = page.data && page.data.kind in RECORDS ? RECORDS[page.data.kind as keyof typeof RECORDS] : undefined
  const recordId = (kind && page.data?.entityId) || null
  const record = useQuery({
    queryKey: tournamentKeys.one(kind ?? "teams", actorKey, recordId),
    queryFn: ({ signal }) => tournamentApi.read(kind!, recordId!, signal),
    enabled: !!recordId,
    refetchOnWindowFocus: false,
  })
  if (page.isLoadingError || record.isLoadingError)
    return (
      <ErrorState
        className="m-auto p-6"
        message={page.isLoadingError ? pageError(page.error) : tournamentError(record.error)}
        onRetry={() => void (page.isLoadingError ? page.refetch() : record.refetch())}
      />
    )
  if (!page.data?.content || (recordId && !record.data))
    return <LoadingState className="m-auto">Đang mở hồ sơ…</LoadingState>
  return <ProfileEntry key={pageId} opened={{ page: page.data, record: record.data }} access={access} {...way} />
}

/**
 * A team or a player opened by its tournament record: `onFound` goes on to its page. One that has none yet, as a record
 * an import made may not, offers to start it.
 */
export function RecordPane({
  kind,
  recordId,
  access: { actorKey, canWrite },
  onFound,
}: {
  kind: keyof typeof RECORDS
  recordId: string
  access: Access
  onFound: (page: CommunityProfile) => void
}) {
  const client = useQueryClient()
  const pages = useQuery({
    queryKey: pageKeys.directory.profilesOf(actorKey, kind, [recordId]),
    queryFn: ({ signal }) => directoryApi.profiles({ kind, entityIds: [recordId], size: 1 }, signal),
    staleTime: 30_000,
  })
  const missing = pages.isSuccess && !pages.data.items.length
  const record = useQuery({
    queryKey: tournamentKeys.one(RECORDS[kind], actorKey, recordId),
    queryFn: ({ signal }) => tournamentApi.read(RECORDS[kind], recordId, signal),
    enabled: missing,
  })
  const start = useMutation({
    meta: { silent: true },
    mutationFn: () => {
      const content = record.data!.content as TeamContent | PlayerContent
      const name = "name" in content ? content.name : content.nickname
      return pageApi.create(
        kind,
        content.code,
        {
          ...emptyProfile(name),
          country: content.country ?? null,
          ...("name" in content && { shortName: content.shortName ?? null, avatarUrl: content.logoUrl ?? null }),
        },
        recordId,
      )
    },
    onSuccess: async (page) => {
      await client.invalidateQueries({ queryKey: pageKeys.all })
      onFound(page)
    },
  })
  const found = pages.data?.items[0]
  const go = useRef(onFound)
  go.current = onFound
  useEffect(() => {
    if (found) go.current(found)
  }, [found])
  if (pages.isError || record.isError)
    return (
      <ErrorState
        className="m-auto p-6"
        message={pages.isError ? pageError(pages.error) : tournamentError(record.error)}
        onRetry={() => void (pages.isError ? pages.refetch() : record.refetch())}
      />
    )
  if (!missing || !record.data) return <LoadingState className="m-auto">Đang mở hồ sơ…</LoadingState>
  const { content } = record.data
  return (
    <div className="m-auto grid justify-items-center gap-3 p-6 text-center">
      <h2 className="type-section-title">{"name" in content ? content.name : playerName(content.nickname)}</h2>
      <EmptyState>Chưa có trang hồ sơ</EmptyState>
      {canWrite && (
        <Button disabled={start.isPending} onClick={() => start.mutate()}>
          <Plus /> {start.isPending ? "Đang tạo…" : "Tạo trang"}
        </Button>
      )}
      {start.isError && (
        <p role="alert" className="type-body text-destructive">
          {pageError(start.error)}
        </p>
      )}
    </div>
  )
}
