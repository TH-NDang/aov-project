import { Link } from "react-router"
import { useInfiniteQuery } from "@tanstack/react-query"
import { ArrowRight } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { competitionApi, competitionKeys } from "@/features/competition/competition-api"
import { Section } from "@/features/community/components/profile-form-primitives"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { SeasonTile } from "@/components/circuit-mark-tile"
import { tournamentMark, useCircuitMarks } from "@/features/competition/use-circuit-marks"
import { eventDays } from "@/features/esports/model/labels"

export function OrganizationCompetitions({
  organizationId,
  actorKey,
  kind = "ORGANIZATION",
}: {
  organizationId: string
  actorKey: string
  kind?: "ORGANIZATION" | "CIRCUIT"
}) {
  const circuit = kind === "CIRCUIT"
  const query = useInfiniteQuery({
    queryKey: competitionKeys.ofOrganization(actorKey, kind, organizationId),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      circuit
        ? competitionApi.inCircuit(organizationId, pageParam)
        : competitionApi.organizedBy(organizationId, pageParam),
    getNextPageParam: nextPageOf,
  })
  const competitions = query.data?.pages.flatMap((page) => page.items) ?? []
  const marks = useCircuitMarks()
  // An organization may own teams and broadcast nothing; a circuit without a season is one to fill.
  if (!circuit && query.isSuccess && !competitions.length) return null
  return (
    <Section
      title={circuit ? "Các mùa giải" : "Giải đã phát sóng"}
      action={
        !!competitions.length && <span className="type-meta">{query.data!.pages[0]!.totalElements} mùa giải</span>
      }
    >
      {query.isPending ? (
        <p className="type-body" role="status">
          Đang tải giải đấu…
        </p>
      ) : query.isLoadingError ? (
        <div className="space-y-3" role="alert">
          <p className="type-body">Chưa tải được giải đấu. Hãy kiểm tra kết nối và thử lại.</p>
          <Button variant="outline" onClick={() => void query.refetch()}>
            Thử lại
          </Button>
        </div>
      ) : !competitions.length ? (
        <p className="type-meta">Chưa có mùa nào. Chọn hệ thống giải ở phần Thiết lập của giải.</p>
      ) : (
        <>
          <div className="divide-y rounded-lg border">
            {competitions.map((entry) => (
              <Link
                key={entry.id}
                to={`/tournaments/${entry.id}?step=0`}
                className="flex items-center gap-3 px-3 py-2 hover:bg-muted/50"
              >
                <SeasonTile
                  mark={tournamentMark(marks, entry.id, entry.tournament.code)}
                  url={entry.tournament.logoUrl}
                  darkUrl={entry.tournament.logoDarkUrl}
                />
                <div className="min-w-0 flex-1">
                  <h3 className="type-body break-words">{entry.tournament.name}</h3>
                  <p className="type-meta">{eventDays(entry.tournament)}</p>
                  <p className="type-meta">
                    {entry.entrants} đội, {entry.matches} trận
                  </p>
                </div>
                <span className="type-label rounded-md bg-muted px-2 py-1">
                  {entry.publishedAt ? "Đã xuất bản" : "Bản nháp"}
                </span>
                <ArrowRight className="hidden size-4 shrink-0 text-muted-foreground sm:block" />
              </Link>
            ))}
          </div>
          <InfiniteScroll query={query} label="Đang tải thêm giải đấu" />
        </>
      )}
    </Section>
  )
}
