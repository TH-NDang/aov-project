import { useState } from "react"
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Eye, EyeOff, Heart } from "lucide-react"
import { Badge } from "@aov/ui/components/badge"
import { Button } from "@aov/ui/components/button"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { Input } from "@aov/ui/components/input"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { Segmented } from "@/components/segmented"
import { errorMessage } from "@/lib/api/errors"
import { gameModeApi, gameModeKeys, type AdminLineup, type GuideContent } from "../game-mode-api"

const SHOWN = [
  ["ALL", "Tất cả"],
  ["VISIBLE", "Đang hiện"],
  ["HIDDEN", "Đã ẩn"],
] as const

/** The lineups readers shared on the Wiki; one that does not belong there is hidden with a reason its author reads. */
export function GuideCommunity({
  modeId,
  canPublish,
  units,
}: {
  modeId: string
  canPublish: boolean
  units: GuideContent["units"]
}) {
  const [status, setStatus] = useState<(typeof SHOWN)[number][0]>("ALL")
  const list = useInfiniteQuery({
    queryKey: gameModeKeys.community(modeId, status),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      gameModeApi.community(modeId, status === "ALL" ? null : status, pageParam, signal),
    getNextPageParam: nextPageOf,
  })
  const lineups = list.data?.pages.flatMap((page) => page.items) ?? []
  const names = new Map(units.map((unit) => [unit.code, unit.name]))
  return (
    <section className="grid max-w-5xl gap-4" aria-label="Đội hình cộng đồng">
      <div className="flex">
        <Segmented label="Lọc đội hình" value={status} options={SHOWN} onChange={setStatus} />
      </div>
      {list.isPending ? (
        <LoadingState />
      ) : list.isLoadingError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : lineups.length === 0 ? (
        <EmptyState>Chưa có đội hình nào.</EmptyState>
      ) : (
        <>
          <ul className="divide-y">
            {lineups.map((lineup) => (
              <Lineup key={lineup.id} modeId={modeId} lineup={lineup} names={names} canPublish={canPublish} />
            ))}
          </ul>
          <InfiniteScroll query={list} label="Đang tải thêm đội hình…" />
        </>
      )}
    </section>
  )
}

function Lineup({
  modeId,
  lineup,
  names,
  canPublish,
}: {
  modeId: string
  lineup: AdminLineup
  names: Map<string, string>
  canPublish: boolean
}) {
  const client = useQueryClient()
  // The reason being written before the lineup is hidden.
  const [reason, setReason] = useState<string | null>(null)
  const change = useMutation({
    meta: { silent: true },
    mutationFn: (hidden: boolean) =>
      gameModeApi.visibility(modeId, lineup.id, lineup.version, hidden, hidden ? reason?.trim() : undefined),
    onSuccess: () => {
      setReason(null)
      return client.invalidateQueries({ queryKey: gameModeKeys.communities(modeId) })
    },
  })
  const hidden = lineup.status === "HIDDEN"
  return (
    <li className="grid gap-2 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <strong className="type-label">{lineup.name}</strong>
        {hidden && <Badge variant="destructive">Đã ẩn</Badge>}
        <span className="type-meta inline-flex items-center gap-1" title="Lượt thích">
          <Heart className="size-3.5" aria-label="Lượt thích" /> {lineup.likes}
        </span>
        {canPublish && reason === null && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="ml-auto"
            aria-label={`${hidden ? "Hiện lại" : "Ẩn"} ${lineup.name}`}
            disabled={change.isPending}
            onClick={() => (hidden ? change.mutate(false) : setReason(""))}
          >
            {hidden ? <Eye /> : <EyeOff />} {hidden ? "Hiện lại" : "Ẩn"}
          </Button>
        )}
      </div>
      <p className="type-meta">{lineup.units.map((unit) => names.get(unit.unitCode) ?? unit.unitCode).join(", ")}</p>
      {lineup.note && <p className="type-body">{lineup.note}</p>}
      {lineup.hiddenReason && <p className="type-meta">Lý do ẩn: {lineup.hiddenReason}</p>}
      {reason !== null && (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (reason.trim()) change.mutate(true)
          }}
        >
          <Input
            autoFocus
            className="max-w-80 flex-1"
            aria-label={`Lý do ẩn ${lineup.name}`}
            placeholder="Lý do ẩn, người đăng đọc được"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <Button type="submit" disabled={!reason.trim() || change.isPending}>
            Ẩn
          </Button>
          <Button type="button" variant="ghost" onClick={() => setReason(null)}>
            Thôi
          </Button>
        </form>
      )}
      {change.error && (
        <p role="alert" className="type-body text-destructive">
          {errorMessage(change.error)}
        </p>
      )}
    </li>
  )
}
