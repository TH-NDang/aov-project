import { Replace } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { LANE_LABELS } from "@/lib/lanes"
import { formatNumber } from "@/lib/text"
import type { FinalFigures, StrongerRival } from "../model/best-lineup-model"
import type { LinkedName } from "../model/final-table-model"

/** A lane on which the runner-up's player did better in the final, with the names the form writes. */
export type NamedRival = StrongerRival & { championName: string; rivalName: LinkedName; team: LinkedName }

const figures = ({ mvps, kda }: FinalFigures) =>
  `${mvps} MVP ván${kda === null ? "" : `, KDA ${formatNumber(kda, { maximumFractionDigits: 1 })}`}`

/** The lanes worth a look once the champion's five stand in the form, each with a button that puts the other in. */
export function LineupRivals({ rivals, onPick }: { rivals: NamedRival[]; onPick: (rival: NamedRival) => void }) {
  return (
    <ul className="space-y-2" aria-label="Tuyển thủ á quân nổi trội hơn">
      {rivals.map((entry) => (
        <li
          key={entry.lane}
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-(--aov-info-soft) px-3 py-2"
        >
          <p className="type-body min-w-0 flex-1 basis-60">
            {LANE_LABELS[entry.lane].name}: {entry.rivalName.name} của {entry.team.name} nổi trội hơn trong trận chung
            kết ({figures(entry.rival)}). {entry.championName} có {figures(entry.champion)}.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => onPick(entry)}>
            <Replace className="size-4" aria-hidden />
            Chọn {entry.rivalName.name}
          </Button>
        </li>
      ))}
    </ul>
  )
}
