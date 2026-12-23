import { Minus, Plus, X } from "lucide-react"
import { ArcanaMark } from "@aov/ui/components/arcana-mark"
import { ArcanaLevelRing } from "@aov/ui/components/arcana-level-ring"
import { ArcanaTotals } from "@aov/ui/components/arcana-totals"
import { Button } from "@aov/ui/components/button"
import {
  ARCANA_PAGE_COLORS,
  ARCANA_PAGE_SLOTS,
  addArcana,
  arcanaChoices,
  arcanaPlaced,
  arcanaRoom,
  fillArcana,
  removeArcana,
  type ArcanaPiece,
} from "@aov/ui/lib/arcana-page"
import { arcanaSymbolRank } from "@aov/ui/lib/arcana-symbols"
import { arcanaPageLevel, arcanaPageTotals } from "@aov/ui/lib/arcana-totals"
import { referenceName, type BuildReferences } from "./build-references"
import type { BuildDraft } from "./builds-model"
import { ReferenceIcon, ReferencePicker } from "./reference-picker"

type Entry = BuildDraft["arcana"][number]

const COLOR_NAMES: Record<string, string> = { RED: "Đỏ", PURPLE: "Tím", GREEN: "Xanh" }

/**
 * A build's arcana page color by color, by the shared page rules: a color holds ten pieces, an arcana picked takes the
 * color's free slots, and a full color offers no other arcana until a piece is taken off. Arcana that look alike sit
 * together. What the page gives in all follows the colors. What the capture read without a known color stays listed
 * apart, to be removed.
 */
export function BuildArcanaPage({
  value,
  references,
  onChange,
}: {
  value: Entry[]
  references: BuildReferences
  onChange: (next: Entry[]) => void
}) {
  const colorOf = (id: string) => references.arcana(id)?.color
  const page: ArcanaPiece[] = value.flatMap((entry) =>
    entry.arcanaId && colorOf(entry.arcanaId) ? [{ id: entry.arcanaId, count: entry.quantity }] : [],
  )
  const apart = value.filter((entry) => !entry.arcanaId || !colorOf(entry.arcanaId))
  const write = (next: ArcanaPiece[]) =>
    onChange([...next.map((piece) => ({ arcanaId: piece.id, quantity: piece.count })), ...apart])
  const look = (id: string) => arcanaSymbolRank(colorOf(id), references.arcana(id)?.statKeys)
  const pool = references.options.arcana.filter(references.onArcanaPage)
  const totals = arcanaPageTotals(page, (id) => references.arcana(id)?.stats)

  if (!references.arcanaLoaded) return <p className="type-meta">Đang tải ngọc…</p>
  return (
    <div className="grid gap-1.5" role="group" aria-label="Bảng ngọc">
      {ARCANA_PAGE_COLORS.map((color) => {
        const name = COLOR_NAMES[color]
        const placed = arcanaPlaced(page, colorOf, color)
        const room = arcanaRoom(page, colorOf, color)
        const pieces = page.filter((piece) => colorOf(piece.id) === color).sort((a, b) => look(a.id) - look(b.id))
        const offered = new Set(arcanaChoices(pool, page, colorOf, color, (entity) => entity.id).map((e) => e.id))
        return (
          <div key={color} data-arcana={color} className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex w-24 shrink-0 items-center gap-1.5">
              <ArcanaMark color={color} className="size-4 shrink-0" />
              <span className="type-label">{name}</span>
              <span className="type-meta tabular-nums">
                {placed}/{ARCANA_PAGE_SLOTS}
              </span>
            </span>
            {pieces.map((piece) => {
              const label = referenceName(references.lookup("arcana", piece.id))
              return (
                <span key={piece.id} className="inline-flex items-center gap-0.5 rounded-md border pr-0.5">
                  <ReferenceIcon kind="arcana" id={piece.id} references={references} className="size-8" />
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    aria-label={`Bớt một viên ${label}`}
                    onClick={() => write(removeArcana(page, piece.id))}
                  >
                    <Minus aria-hidden="true" />
                  </Button>
                  <span className="type-body w-5 text-center tabular-nums" aria-label={`${piece.count} viên`}>
                    {piece.count}
                  </span>
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    aria-label={`Thêm một viên ${label}`}
                    disabled={!room}
                    onClick={() => write(addArcana(page, colorOf, piece.id))}
                  >
                    <Plus aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    aria-label={`Bỏ ${label}`}
                    onClick={() => write(removeArcana(page, piece.id, piece.count))}
                  >
                    <X aria-hidden="true" />
                  </Button>
                </span>
              )
            })}
            {/* A full color offers nothing new, so it has no way to add one. */}
            {room > 0 && (
              <ReferencePicker
                kind="arcana"
                value={null}
                references={references}
                label={`Thêm ngọc ${name}`}
                filter={(entity) => offered.has(entity.id)}
                order={(a, b) => look(a.id) - look(b.id)}
                trigger={
                  <span className="inline-flex h-8 items-center gap-1 rounded-md border border-dashed px-2 type-meta">
                    <Plus className="size-3.5" aria-hidden="true" />
                    {placed ? `Còn ${room} ô` : "Thêm"}
                  </span>
                }
                onChange={(id) => id && write(fillArcana(page, colorOf, id))}
              />
            )}
          </div>
        )
      })}
      {totals.length > 0 && (
        <div className="flex flex-wrap items-start gap-1.5">
          <span className="type-label w-24 shrink-0 pt-1">Tổng</span>
          {/* The level as the game's ring shows it; the totals stand beside it, so the ring needs no popup here. */}
          <ArcanaLevelRing
            level={arcanaPageLevel(page, (id) => references.arcana(id)?.tier)}
            totals={[]}
            locale="vi-VN"
            className="[--aov-arcana-ring-size:32px]"
          />
          <ArcanaTotals totals={totals} locale="vi-VN" className="ml-2 w-full max-w-72" />
        </div>
      )}
      {apart.length > 0 && (
        <ul className="flex flex-wrap items-center gap-1.5" aria-label="Ngọc chưa rõ màu">
          {apart.map((entry, at) => (
            <li
              key={`${entry.arcanaId ?? "unknown"}-${at}`}
              className="inline-flex items-center gap-1 rounded-md border pr-0.5"
            >
              <ReferenceIcon kind="arcana" id={entry.arcanaId} references={references} className="size-8" />
              <span className="type-meta">×{entry.quantity}, chưa rõ màu</span>
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label="Bỏ ngọc chưa rõ màu"
                onClick={() => onChange(value.filter((other) => other !== entry))}
              >
                <X aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
