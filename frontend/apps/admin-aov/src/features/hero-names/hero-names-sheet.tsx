import { EntityReferenceArtwork } from "@aov/ui/components/entity-reference-icon"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { Input } from "@aov/ui/components/input"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { stepOnEnter } from "@/lib/step-on-enter"
import { shownText, type HeroNameRow, type NAME_COLUMNS } from "./hero-names-model"
import type { HeroNames } from "./use-hero-names"
import "./hero-names-sheet.css"

const MAX_NAME = 200
const MAX_NAMES = 1000
const KEEPS_ENGLISH = new Set<string>(["TH", "ID"])

/** One line for each hero, one box for each name. The Thai and Indonesian games keep the English name unless told. */
export function HeroNamesSheet({
  rows: listed,
  scope,
  columns,
  names,
}: {
  rows: readonly HeroNameRow[]
  scope: string
  columns: typeof NAME_COLUMNS
  names: HeroNames
}) {
  const { rows, loader } = useRevealedRows(listed, scope, 40)
  if (!listed.length) return <p className="hns-none type-body">Không có tướng nào khớp.</p>
  const single = columns.length === 1

  return (
    <div className="hns" data-single={single || undefined}>
      <div className="hns-head type-meta" aria-hidden>
        <span>Tướng</span>
        {columns.map((column) => (
          <span key={column.key}>{column.label}</span>
        ))}
      </div>
      <ul onKeyDown={(event) => stepOnEnter(event, `[data-hero-name="${nameColumn(event.target)}"]`)}>
        {rows.map((row) => (
          <li key={row.id} className="hns-row">
            <div className="hns-who">
              <EntityReferenceArtwork entity={row.hero} resolveIcon={names.resolveIcon} defer className="size-9" />
              <div className="min-w-0">
                <p className="type-label">{row.name}</p>
                {row.english && <p className="type-meta">{row.english}</p>}
              </div>
            </div>
            {columns.map((column) => (
              <Input
                key={column.key}
                data-hero-name={column.key}
                lang={column.locale}
                aria-label={`${column.label}: ${row.name}`}
                placeholder={KEEPS_ENGLISH.has(column.key) ? (row.english ?? row.name) : undefined}
                maxLength={column.holds === "name" ? MAX_NAME : MAX_NAMES}
                value={shownText(row, names.edits, column.key)}
                disabled={!names.mayEdit || names.saving}
                onChange={(event) => names.type(row, column.key, event.target.value)}
              />
            ))}
          </li>
        ))}
      </ul>
      <InfiniteScroll query={loader} label="Đang tải thêm" />
    </div>
  )
}

/** Enter goes down the column being typed. */
const nameColumn = (box: EventTarget) => (box instanceof HTMLElement && box.dataset.heroName) || ""
