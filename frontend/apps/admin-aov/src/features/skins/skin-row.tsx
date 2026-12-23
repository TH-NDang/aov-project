import { memo } from "react"
import { ArrowUpRight, ChevronDown, Copy } from "lucide-react"
import { Link } from "react-router"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { DEFAULT_LOCALE, ENGLISH_LOCALE } from "@aov/ui/lib/translation-fallback"
import { MediaImage } from "@/components/media-image"
import { SkinBadgePicker } from "@/features/media/components/badges/skin-badge-picker"
import { readsAlike } from "@/features/translations/typed-texts"
import { DateCell } from "./date-cell"
import { editorPath, type SheetRow } from "./skins-model"
import { cellProblems, type TypedCells } from "./typed-cells"
import "./skin-row.css"

export interface RowActions {
  onType: (row: SheetRow, change: TypedCells) => void
  onOpen: (row: SheetRow) => void
  onApprove: (rows: SheetRow[]) => void
}

export interface RowRights {
  dates: boolean
  /** Names and badges are published with the hero. */
  skins: boolean
}

const NOTHING: TypedCells = {}

/** A skin, or one form of a hero with forms, with each thing an editor fills in where it is read. */
export const SkinRow = memo(function SkinRow({
  row,
  typed = NOTHING,
  offered,
  may,
  onType,
  onOpen,
  onApprove,
}: RowActions & {
  row: SheetRow
  typed?: TypedCells
  /** The English name another skin with the same name already has. */
  offered?: string
  may: RowRights
}) {
  const problems = cellProblems({ row, cells: typed })
  const badge = typed.badge === undefined ? row.badge : typed.badge
  const english = typed.english ?? row.english ?? ""
  // A name without Vietnamese letters may stand as it is in English.
  const copies = !english && may.skins && !offered && readsAlike(row.title)
  return (
    <li className="skr">
      <MediaImage path={row.face} className="skr-face" />
      <div className="skr-name">
        <span className="type-body skr-title">{row.title}</span>
        <span className="skr-under type-meta">{row.skinKey ? row.badge?.name : "Dạng"}</span>
      </div>
      <div className="skr-badge" data-cell-of="badge">
        {row.skinKey && (
          <SkinBadgePicker
            value={badge?.code ?? null}
            locale={DEFAULT_LOCALE}
            onChange={(code, name) => onType(row, { badge: code ? { code, name } : null })}
            trigger={
              <button
                type="button"
                className="skr-pick type-body"
                data-empty={!badge || undefined}
                data-typed={typed.badge !== undefined || undefined}
                disabled={!may.skins}
                aria-label={`Bậc của ${row.title}: ${badge?.name ?? "chưa có"}, đổi`}
              >
                {badge?.icon && <MediaImage path={badge.icon} className="skr-icon" />}
                <span className="truncate">{badge?.name ?? "Chọn bậc"}</span>
                <ChevronDown aria-hidden />
              </button>
            }
          />
        )}
      </div>
      <div data-cell-of="date">
        <DateCell
          row={row}
          typed={typed}
          problem={problems.date}
          disabled={!may.dates}
          onType={onType}
          onOpen={onOpen}
          onApprove={onApprove}
        />
      </div>
      <div className="skr-english" data-cell-of="english">
        {row.skinKey && (
          <>
            <div className="skr-box" data-copies={copies || undefined}>
              <Input
                data-cell="english"
                data-quiet={!!row.english || undefined}
                lang={ENGLISH_LOCALE}
                autoComplete="off"
                aria-label={`Tên tiếng Anh của ${row.title}`}
                placeholder="Tên tiếng Anh"
                maxLength={120}
                value={english}
                disabled={!may.skins}
                onChange={(event) => onType(row, { english: event.target.value })}
              />
              {copies && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="skr-copy"
                  aria-label={`Chép tên gốc: ${row.title}`}
                  title="Chép tên gốc"
                  onClick={() => onType(row, { english: row.title })}
                >
                  <Copy aria-hidden />
                </Button>
              )}
            </div>
            {!english && may.skins && offered && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="skr-offer"
                onClick={() => onType(row, { english: offered })}
              >
                <span className="truncate">Dùng “{offered}”</span>
              </Button>
            )}
            {problems.english && <p className="skr-problem type-meta">{problems.english}</p>}
          </>
        )}
      </div>
      <Button asChild variant="ghost" size="icon" className="skr-open">
        <Link to={editorPath(row)} aria-label={`Mở trang của ${row.title}`} title="Mở trang tướng">
          <ArrowUpRight aria-hidden />
        </Link>
      </Button>
    </li>
  )
})
