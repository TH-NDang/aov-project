import type { CapacityLevel, StorageSummary } from "@/features/files/files-api"
import { groupLabel, SIZED_COPIES_GROUP } from "@/features/files/files-format"

/** One kind of file in the stores, and the page where its files are. */
export interface Holding {
  key: string
  name: string
  files: number
  bytes: number
  to?: string
}

/** What takes the room, whichever store it is in, the largest first. */
export function holdings({ buckets }: StorageSummary): Holding[] {
  return buckets
    .flatMap<Holding>(({ role, files, bytes, groups }) =>
      role === "STAGING"
        ? [{ key: role, name: "Tải lên đang chờ", files, bytes }]
        : groups.map((group) => ({
            key: `${role}:${group.key}`,
            name: groupLabel(role, group.key),
            files: group.files,
            bytes: group.bytes,
            to:
              role === "SOURCES"
                ? "/files/sources"
                : group.key === SIZED_COPIES_GROUP
                  ? undefined
                  : `/files?type=${group.key}&needsCredit=false`,
          })),
    )
    .filter(({ bytes }) => bytes > 0)
    .sort((a, b) => b.bytes - a.bytes)
}

/** How many of the largest are worth reading: the rest together take less than a twentieth of the room. */
export function mainHoldings(all: readonly Holding[]) {
  const total = all.reduce((sum, { bytes }) => sum + bytes, 0)
  let seen = 0
  const at = all.findIndex(({ bytes }) => (seen += bytes) >= total * 0.95)
  // One line that says something is left would take as much room as the kind it leaves out.
  return at < 0 || at + 2 >= all.length ? all.length : at + 1
}

/**
 * What the month costs in US dollars. R2 bills whole units past the free tier, but a running estimate reads better
 * unrounded.
 */
export function monthCost({ storage, operations, freeTier, prices, bytesPerGigabyte }: StorageSummary) {
  const past = (used: number, free: number) => Math.max(0, used - free)
  return (
    (past(storage.bytes, freeTier.storageBytes) / bytesPerGigabyte) * prices.storageUsdPerGigabyteMonth +
    (past(operations.classA, freeTier.classAOperations) / 1_000_000) * prices.classAUsdPerMillion +
    (past(operations.classB, freeTier.classBOperations) / 1_000_000) * prices.classBUsdPerMillion
  )
}

const ORDER: CapacityLevel[] = ["OK", "WARNING", "CRITICAL", "OVER"]

/** The state of whichever limit is nearest. */
export const worstLevel = ({ storage, operations }: StorageSummary) =>
  [storage.level, operations.classALevel, operations.classBLevel].reduce((worst, level) =>
    ORDER.indexOf(level) > ORDER.indexOf(worst) ? level : worst,
  )

/** Months from the first upload on, the newest first; the current month always stays, even when nothing came in. */
export function uploadMonths({ months }: StorageSummary) {
  const first = months.findIndex(({ files }) => files > 0)
  return months.slice(first < 0 ? -1 : first).reverse()
}
