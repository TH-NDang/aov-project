import { useCallback, useRef } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { publishingKeys, type MarketReleases } from "@/lib/api/publishing-api"
import { formatNumber } from "@/lib/text"
import { useWorkQueue } from "@/components/work-queue/use-work-queue"
import { RELEASE_REGION } from "@/features/publishing/model/release-dates"
import { approveDates } from "./approve-dates"
import { rowKey, type SheetRow } from "./skins-model"

const NO_ROWS: SheetRow[] = []
const keyOf = (row: SheetRow) => row.key

/** Approves dates from the sheet: they show as approved at once, and the message that says so takes it back. */
export function useDateReview() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: publishingKeys.allReleases })
  const { run } = useWorkQueue({ rows: NO_ROWS, keyOf, refresh })
  const latest = useRef(run)
  latest.current = run
  return useCallback(
    (rows: SheetRow[]) => {
      const keys = new Set(rows.map(keyOf))
      const now = new Date().toISOString()
      client.setQueryData<MarketReleases>(
        publishingKeys.marketReleases(RELEASE_REGION),
        (market) =>
          market && {
            ...market,
            items: market.items.map((item) =>
              keys.has(rowKey(item.heroId, item.skinKey)) ? { ...item, reviewedAt: now } : item,
            ),
          },
      )
      latest.current({
        items: rows,
        keep: true,
        done: rows.length > 1 ? `Đã duyệt ${formatNumber(rows.length)} ngày` : `Đã duyệt ngày của ${rows[0]!.title}`,
        write: async () => {
          const written = await approveDates(rows)
          await client.invalidateQueries({ queryKey: publishingKeys.allReleases })
          return written
        },
      })
    },
    [client],
  )
}
