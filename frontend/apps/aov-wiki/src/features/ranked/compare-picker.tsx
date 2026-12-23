import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/public-overlay"
import type { HeroRankingSnapshot } from "@aov/ui/lib/hero-ranking"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiText } from "../../context/wiki-context"
import { patchDayLabel } from "../../lib/patch-day-label"
import type { RankedComparison } from "./use-ranked"
import "./compare-picker.css"

/** The day a capture was made, on its own market's calendar. */
export const captureDay = (snapshot: Pick<HeroRankingSnapshot, "capturedAt" | "sourceTimeZone">) =>
  patchDayLabel(snapshot.capturedAt, snapshot.sourceTimeZone ?? "Asia/Ho_Chi_Minh")

/** What a comparison measures: a patch by its day, several patches that no capture parts, or the last two captures. */
export function useComparisonName() {
  const text = useWikiText()
  return (comparison: RankedComparison, short = false) => {
    const days = comparison.patches.map((patch) => patchDayLabel(patch.day, patch.timeZone))
    if (!days.length) return text("So với lần trước", "Since the last update")
    if (days.length === 1) return text(`Sau bản ${days[0]}`, `After version ${days[0]}`)
    if (short) return text(`Sau ${days.length} bản cập nhật`, `After ${days.length} versions`)
    return text(
      `Sau các bản ${days.slice(0, -1).join(", ")} và ${days.at(-1)}`,
      `After versions ${days.slice(0, -1).join(", ")} and ${days.at(-1)}`,
    )
  }
}

/**
 * Which change the page measures: a menu of the patches, newest first, each with the two captures it is measured
 * between. `titled` makes the choice the first line of a phone's page, large with its captures under it.
 */
export function ComparePicker({
  comparisons,
  comparison,
  snapshots,
  titled = false,
  onChoose,
}: {
  comparisons: readonly RankedComparison[]
  comparison: RankedComparison
  snapshots: readonly HeroRankingSnapshot[]
  titled?: boolean
  onChoose: (key: string) => void
}) {
  const text = useWikiText()
  const name = useComparisonName()
  const span = (entry: RankedComparison) =>
    text(
      `${captureDay(snapshots[entry.after]!)} so với ${captureDay(snapshots[entry.before]!)}`,
      `${captureDay(snapshots[entry.after]!)} against ${captureDay(snapshots[entry.before]!)}`,
    )
  const face = (
    <>
      <span className="wiki-compare-name">{name(comparison, titled || comparisons.length > 1)}</span>
      {titled && <span className="wiki-compare-span">{span(comparison)}</span>}
    </>
  )
  if (comparisons.length < 2)
    return (
      <span className="wiki-compare" data-titled={titled || undefined} data-fixed="">
        {face}
      </span>
    )
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger className="wiki-compare" data-titled={titled || undefined}>
        {face}
        <WikiIcon name="chevron" size={titled ? 18 : 16} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={titled ? "start" : "end"}
        sideOffset={6}
        className="wiki-compare-menu"
        drawerTitle={text("Xem tăng giảm sau bản nào", "Which version to measure")}
      >
        {comparisons.map((entry) => (
          <DropdownMenuItem
            key={entry.key}
            className="wiki-compare-option"
            data-chosen={entry === comparison ? "" : undefined}
            onSelect={() => onChoose(entry.key)}
          >
            <span>
              <strong>{name(entry)}</strong>
              <small>{span(entry)}</small>
            </span>
            {entry === comparison && (
              <>
                <WikiIcon name="check" size={18} />
                <span className="sr-only">{text("Đang xem", "Showing")}</span>
              </>
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
