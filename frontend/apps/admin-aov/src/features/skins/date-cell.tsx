import { Check, CircleCheck, ExternalLink } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { releaseText, sourceKindLabels, sourceSite } from "@/features/publishing/model/release-dates"
import { waitsForReview, type SheetRow } from "./skins-model"
import { dateText, type TypedCells } from "./typed-cells"
import "./date-cell.css"

/**
 * When a line came out in Vietnam: a box to type the date into while it is unknown, then where it was read; a recorded
 * date opens its full form, and one that waits is checked against its source and approved here.
 */
export function DateCell({
  row,
  typed,
  problem,
  disabled,
  onType,
  onOpen,
  onApprove,
}: {
  row: SheetRow
  typed?: Pick<TypedCells, "date" | "source">
  problem?: string
  disabled: boolean
  onType: (row: SheetRow, change: TypedCells) => void
  onOpen: (row: SheetRow) => void
  onApprove: (rows: SheetRow[]) => void
}) {
  const { release } = row
  if (!release)
    return (
      <div className="skd">
        <Input
          data-cell="date"
          inputMode="numeric"
          autoComplete="off"
          aria-label={`Ngày ra mắt của ${row.title}`}
          aria-invalid={!!problem && !typed?.source}
          placeholder="ngày/tháng/năm"
          maxLength={10}
          value={typed?.date ?? ""}
          disabled={disabled}
          onChange={(event) => onType(row, { date: event.target.value })}
        />
        {typed?.date && (
          <>
            <Input
              type="url"
              inputMode="url"
              autoComplete="off"
              aria-label={`Link nguồn của ngày ra mắt ${row.title}`}
              placeholder="Link nguồn"
              maxLength={2048}
              value={typed.source ?? ""}
              disabled={disabled}
              onChange={(event) => onType(row, { source: event.target.value })}
            />
            {(problem || !typed.source) && (
              <p className="type-meta" data-problem={!!problem || undefined}>
                {problem ?? "Chưa có nguồn thì chờ duyệt"}
              </p>
            )}
          </>
        )}
      </div>
    )

  const [source] = release.sources
  const waits = waitsForReview(row)
  return (
    <div className="skd-known">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="skd-date"
        disabled={disabled}
        title="Sửa ngày và nguồn"
        aria-label={`Ngày ra mắt của ${row.title}: ${releaseText(release)}, sửa`}
        onClick={() => onOpen(row)}
      >
        {dateText(release)}
      </Button>
      {source && (
        <a
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
          className="skd-source type-meta"
          title={[sourceKindLabels[source.kind], source.note, sourceSite(source.url)].filter(Boolean).join("\n")}
          aria-label={`Nguồn: ${sourceKindLabels[source.kind]}`}
        >
          <ExternalLink aria-hidden />
        </a>
      )}
      {waits ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="skd-approve"
          disabled={disabled}
          aria-label={`Duyệt ngày của ${row.title}`}
          onClick={() => onApprove([row])}
        >
          <Check aria-hidden /> Duyệt
        </Button>
      ) : (
        <CircleCheck className="skd-done" role="img" aria-label="Đã duyệt" />
      )}
    </div>
  )
}
