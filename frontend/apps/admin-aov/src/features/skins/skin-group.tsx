import { memo } from "react"
import { Button } from "@aov/ui/components/button"
import { MediaImage } from "@/components/media-image"
import { formatNumber } from "@/lib/text"
import { DateCell } from "./date-cell"
import { groupRows, waitsForReview, type SheetGroup } from "./skins-model"
import { SkinRow, type RowActions, type RowRights } from "./skin-row"
import { cellProblems, type TypedRows } from "./typed-cells"
import "./skin-group.css"

/** A hero and its skins. The hero's own date stands on its line, in the column of the dates. */
export const SkinGroup = memo(function SkinGroup({
  group,
  typed,
  known,
  may,
  approvesAll,
  ...actions
}: RowActions & {
  group: SheetGroup
  typed: TypedRows
  /** English names by the Vietnamese name they stand for. */
  known: ReadonlyMap<string, string>
  may: RowRights
  /** Offers to approve every waiting date of the hero in one go. */
  approvesAll: boolean
}) {
  const own = group.heroes.find((row) => row.heroId === group.id)
  const rows = groupRows(group).filter((row) => row !== own)
  const waiting = groupRows(group).filter(waitsForReview)
  const ownCells = own && typed.get(own.key)?.cells
  return (
    <li>
      <div className="skg">
        <MediaImage path={group.face} className="skg-face" />
        <div className="skg-name">
          <h2 className="type-label">{group.name}</h2>
          {group.skins.length > 0 && <span className="type-meta">{formatNumber(group.skins.length)} trang phục</span>}
        </div>
        {own && (
          <div className="skg-date" data-cell-of="date">
            <DateCell
              row={own}
              typed={ownCells}
              problem={cellProblems({ row: own, cells: ownCells ?? {} }).date}
              disabled={!may.dates}
              {...actions}
            />
          </div>
        )}
        {approvesAll && may.dates && waiting.length > 1 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="skg-all"
            onClick={() => actions.onApprove(waiting)}
          >
            Duyệt cả {formatNumber(waiting.length)} ngày
          </Button>
        )}
      </div>
      {rows.length > 0 && (
        <ul>
          {rows.map((row) => (
            <SkinRow
              key={row.key}
              row={row}
              typed={typed.get(row.key)?.cells}
              offered={known.get(row.title)}
              may={may}
              {...actions}
            />
          ))}
        </ul>
      )}
    </li>
  )
})
