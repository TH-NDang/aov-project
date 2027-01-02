import { useQuery } from "@tanstack/react-query"
import { backendRequest } from "@/app/auth/session"
import { useBuildCaptures } from "@/features/builds/use-builds"
import { useInbox } from "@/features/community/inbox/use-inbox"
import { competitionApi, competitionKeys } from "@/features/competition/competition-api"
import { useTournamentAccess } from "@/features/esports/data/use-esports-data"
import { useContentLocale, usePublicationOverview } from "@/features/publishing/api/publication-overview"
import { readinessRows, readinessSummary } from "@/features/publishing/model/publish-readiness"
import { useMachineRuns } from "@/features/machine-builds/use-machine-builds"
import { useRankingSnapshots } from "@/features/ranking/use-ranking"
import { useWarehouseCatalog } from "@/features/warehouse/api/warehouse-api"
import { createPublishingApi, publishingKeys } from "@/lib/api/publishing-api"
import { defaultRulesetId } from "@/lib/default-ruleset"
import { marketsAwaitingPatch } from "./markets-awaiting"

const publishing = createPublishingApi(backendRequest)

/** Work that is done on a page of its own: what waits there, how much of it, and the way in. */
export interface WorkRow {
  key: string
  title: string
  /** A word more, when the count alone does not say what to do first. */
  note?: string
  count: number
  to: string
}

export interface OtherWork {
  rows: WorkRow[]
  pending: boolean
  failed: boolean
}

type Read = { isPending: boolean; isError: boolean }
const settled = (rows: WorkRow[], reads: readonly Read[]): OtherWork => ({
  rows: rows.filter((row) => row.count > 0),
  pending: reads.some((read) => read.isPending),
  failed: reads.some((read) => read.isError),
})
const NOTHING: OtherWork = { rows: [], pending: false, failed: false }

/** Heroes judged with the rules of the publish button, and markets whose new patch waits to be confirmed. */
function useHeroWork(canRead: boolean): OtherWork {
  const locale = useContentLocale()
  const overview = usePublicationOverview()
  const readiness = useQuery({
    queryKey: publishingKeys.publishReadiness,
    queryFn: ({ signal }) => publishing.publishReadiness(signal),
    enabled: canRead,
    staleTime: 30_000,
  })
  if (!canRead) return NOTHING
  if (!readiness.data || !overview.data) return settled([], [readiness, overview])
  const summary = readinessSummary(readinessRows(readiness.data, overview.data, locale))
  const gap = summary.blockers[0]
  return settled(
    [
      {
        key: "markets",
        title: "Patch mới chờ xác nhận",
        note: "Đã đến ngày áp dụng ở thị trường",
        count: marketsAwaitingPatch(overview.data, overview.data.asOf),
        to: "/game-configuration?tab=markets",
      },
      {
        key: "ready",
        title: "Bản nháp tướng đăng được ngay",
        count: summary.ready,
        to: "/hero/publish-readiness?draft=ready",
      },
      {
        key: "blocked",
        title: "Bản nháp tướng còn thiếu dữ liệu",
        note: gap && `Hay gặp nhất: ${gap.message}`,
        count: summary.blocked,
        to: "/hero/publish-readiness?draft=blocked",
      },
      {
        key: "unpublished",
        title: "Tướng chưa lên Wiki",
        count: summary.unpublished,
        to: "/hero/publish-readiness?published=false",
      },
    ],
    [],
  )
}

/** What a program read or made and a person has to look at: values read from pictures, and builds of the machine. */
function useReadingWork(canRead: boolean): OtherWork {
  const rankings = useRankingSnapshots(canRead)
  const builds = useBuildCaptures(canRead)
  const runs = useMachineRuns(canRead)
  if (!canRead) return NOTHING
  const waiting = (rows: readonly { needsReviewCount: number }[] = []) =>
    rows.reduce((sum, row) => sum + row.needsReviewCount, 0)
  const boards = rankings.data?.items.filter((board) => !board.confirmedAt) ?? []
  const [board] = boards
  const made = runs.data?.items.filter((run) => run.waiting > 0) ?? []
  return settled(
    [
      {
        key: "ranking",
        title: "Số liệu Meta tướng chờ đưa lên Wiki",
        count: boards.length,
        to: board ? `/ranking?snapshot=${board.id}` : "/ranking",
      },
      {
        key: "builds",
        title: "Build đọc từ ảnh chờ duyệt",
        count: waiting(builds.data?.items),
        to: "/builds?show=review",
      },
      {
        key: "machine-builds",
        title: "Build máy tạo chờ duyệt",
        count: made.reduce((sum, run) => sum + run.waiting, 0),
        to: made[0] ? `/machine-builds?run=${made[0].id}&show=WAITING` : "/machine-builds",
      },
    ],
    [rankings, builds, runs],
  )
}

/** The two checks of the item warehouse that block publishing. */
function useItemWork(canRead: boolean): OtherWork {
  const locale = useContentLocale()
  const rulesets = useQuery({
    queryKey: publishingKeys.rulesets,
    queryFn: publishing.rulesets,
    enabled: canRead,
    staleTime: 60_000,
  })
  const items = useWarehouseCatalog("items", canRead ? defaultRulesetId(rulesets.data) : "", locale)
  if (!canRead) return NOTHING
  const incomplete = items.data?.filter((item) => item.missingFields?.length) ?? []
  const unverified = items.data?.filter((item) => item.content.recipeStatus === "UNKNOWN") ?? []
  // Each item is listed at its newest version, so the address names the patch that version is of.
  const first = ([item]: typeof incomplete) => {
    if (!item) return "/items"
    const patch = item.revision.effectiveFromPatchVariantId
    return `/items?${new URLSearchParams({ item: item.id, ...(patch && { patch }) })}`
  }
  return settled(
    [
      { key: "items", title: "Trang bị còn thiếu dữ liệu", count: incomplete.length, to: first(incomplete) },
      { key: "recipes", title: "Công thức chưa xác nhận", count: unverified.length, to: first(unverified) },
    ],
    [items],
  )
}

/** What people wait to hear back about, and tournaments not yet public. */
function useTournamentWork(): OtherWork {
  const { actorKey, canRead, me } = useTournamentAccess()
  const inbox = useInbox()
  const plans = useQuery({
    queryKey: competitionKeys.summaries(actorKey),
    queryFn: competitionApi.summaries,
    enabled: canRead,
    staleTime: 60_000,
  })
  const drafts = plans.data?.filter((plan) => !plan.publishedAt) ?? []
  const recorded = drafts.filter((plan) => plan.matches > 0).length
  return settled(
    [
      {
        key: "requests",
        title: "Yêu cầu, báo cáo và góp ý chờ trả lời",
        count: inbox.total ?? inbox.entries.length,
        to: "/community",
      },
      {
        key: "plans",
        title: "Giải đấu chưa công khai",
        note: recorded ? `${recorded} giải đã có trận` : undefined,
        count: drafts.length,
        to: "/tournaments?work=DRAFT",
      },
    ],
    [inbox, canRead ? plans : { isPending: me.isPending, isError: false }],
  )
}

/** Everything that waits on another page, what can be finished soonest first. */
export function useOtherWork(canRead: boolean): OtherWork {
  const parts = [useTournamentWork(), useHeroWork(canRead), useReadingWork(canRead), useItemWork(canRead)]
  return {
    rows: parts.flatMap((part) => part.rows),
    pending: parts.some((part) => part.pending),
    failed: parts.some((part) => part.failed),
  }
}
