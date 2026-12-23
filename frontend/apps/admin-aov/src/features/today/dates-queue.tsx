import { useMemo } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Button } from "@aov/ui/components/button"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { useSession } from "@/app/auth/auth-gate"
import { MediaImage } from "@/components/media-image"
import { NativeSelect } from "@/components/native-select"
import { releaseText, sourceKindLabels } from "@/features/publishing/model/release-dates"
import { approveDates } from "@/features/skins/approve-dates"
import { useSkinSheet } from "@/features/skins/skins-api"
import { groupRows, waitsForReview, type SheetRow } from "@/features/skins/skins-model"
import { useSearchParam } from "@/hooks/use-search-param"
import { publishingKeys, type ReleaseSourceKind } from "@/lib/api/publishing-api"
import { formatNumber } from "@/lib/text"
import { DateDetail } from "./date-detail"
import { QueuePanes } from "@/components/work-queue/queue-panes"
import { TickedBar } from "@/components/work-queue/ticked-bar"
import { useDetailOpen } from "@/hooks/use-detail-open"
import { useWorkQueue } from "@/components/work-queue/use-work-queue"

const STEP = 40
const keyOf = (row: SheetRow) => row.key
/** What the date rests on: the first source, or nothing. */
const basisOf = (row: SheetRow): ReleaseSourceKind | "NONE" => row.release?.sources[0]?.kind ?? "NONE"

/** Release dates that were gathered and wait for a look at their sources. */
export function DatesQueue() {
  const client = useQueryClient()
  const canWrite = useSession().actor?.capabilities.includes("hero:write") ?? false
  const { groups, read } = useSkinSheet()
  const [basis, setBasis] = useSearchParam("source")
  const waiting = useMemo(() => groups.flatMap(groupRows).filter(waitsForReview), [groups])
  const rows = useMemo(() => waiting.filter((row) => !basis || basisOf(row) === basis), [waiting, basis])
  const view = useDetailOpen()
  const queue = useWorkQueue({
    rows,
    keyOf,
    refresh: () => client.invalidateQueries({ queryKey: publishingKeys.allReleases }),
  })
  const { rows: shown, loader } = useRevealedRows(queue.items, basis, STEP, queue.at + 1)
  const approve = (items: SheetRow[]) => ({
    items,
    done: items.length > 1 ? `Đã duyệt ${formatNumber(items.length)} ngày` : `Đã duyệt ngày của ${items[0]!.title}`,
    write: () => approveDates(items),
  })

  return (
    <QueuePanes
      queue={queue}
      view={view}
      read={read}
      label="Ngày ra mắt"
      empty={basis ? "Nguồn này hết ngày chờ duyệt" : "Hết ngày chờ duyệt"}
      tickLabel={canWrite ? (row) => `Chọn ${row.title}` : undefined}
      shown={shown.length}
      loader={loader}
      lead={
        <>
          {canWrite && (
            <TickedBar
              ticked={queue.ticked.length}
              shown={shown.length}
              onAll={() => queue.tickAll(shown)}
              onNone={queue.untick}
            >
              <Button type="button" size="sm" variant="outline" onClick={() => queue.run(approve(queue.ticked))}>
                Duyệt {formatNumber(queue.ticked.length)}
              </Button>
            </TickedBar>
          )}
          <NativeSelect
            aria-label="Nguồn chính"
            className="ml-auto"
            value={basis}
            onChange={(event) => {
              setBasis(event.target.value)
              queue.untick()
            }}
          >
            <option value="">Mọi nguồn</option>
            {[...Object.entries(sourceKindLabels), ["NONE", "Chưa ghi nguồn"]].map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </>
      }
      row={(row) => (
        <>
          <MediaImage path={row.face} className="size-10 shrink-0 rounded-md object-cover" />
          <span className="min-w-0 flex-1">
            <span className="type-body que-name">{row.title}</span>
            <span className="type-meta block">{row.skinKey ? row.heroName : "Tướng"}</span>
          </span>
          <span className="type-meta tabular-nums">{releaseText(row.release!)}</span>
        </>
      )}
      detail={(row) => (
        <DateDetail
          row={row}
          canWrite={canWrite}
          onApprove={() => queue.run(approve([row]))}
          onLater={queue.at < queue.items.length - 1 ? () => queue.open(queue.at + 1) : undefined}
        />
      )}
    />
  )
}
