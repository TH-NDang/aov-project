import { NativeSelect } from "@/components/native-select"
import { boardPartWord } from "@/features/esports/model/recording-board"
import { COVERED_PARTS, type CoverageMeasure } from "../model/recording-coverage"
import { TOURNAMENT_WORK, type TournamentWork } from "../model/tournament-work"

const WORK = Object.keys(TOURNAMENT_WORK) as TournamentWork[]

/**
 * What the page looks at: how much of every season is recorded, in all or of one part, or only the tournaments that
 * still want one kind of work. A kind nothing waits for is left out.
 */
export function ViewSelect({
  measure,
  work,
  counts,
  onChange,
}: {
  measure: CoverageMeasure
  work: TournamentWork | ""
  /** How many tournaments want each kind of work; missing while that is not known. */
  counts?: Record<TournamentWork, number>
  onChange: (address: { measure: string; work: string }) => void
}) {
  const kinds = WORK.filter((kind) => counts?.[kind] || kind === work)
  return (
    <NativeSelect
      aria-label="Đang xem"
      value={work || measure}
      onChange={({ target: { value } }) =>
        onChange(
          value in TOURNAMENT_WORK ? { work: value, measure: "" } : { work: "", measure: value === "ALL" ? "" : value },
        )
      }
    >
      <optgroup label="Đã ghi được bao nhiêu">
        <option value="ALL">Đã ghi: mọi phần</option>
        {COVERED_PARTS.map((part) => (
          <option key={part} value={part}>
            Đã ghi: {boardPartWord(part)}
          </option>
        ))}
      </optgroup>
      {kinds.length > 0 && (
        <optgroup label="Giải cần làm">
          {kinds.map((kind) => (
            <option key={kind} value={kind}>
              {TOURNAMENT_WORK[kind]}
              {counts && ` (${counts[kind]})`}
            </option>
          ))}
        </optgroup>
      )}
    </NativeSelect>
  )
}
