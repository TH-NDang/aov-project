import { useId } from "react"
import { Link } from "react-router"
import { ExternalLink } from "lucide-react"
import type { WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { HeroAsset } from "@/features/publishing/components/editing/hero-asset"
import { CatalogChangeBadges, catalogChangeRank, type CatalogBadgeKind, type CatalogChange } from "./catalog-changes"

type NoteRow = Omit<CatalogChange, "kinds"> & { kinds: readonly CatalogBadgeKind[] }

/**
 * A patch's changes in one catalog group, read like the Wiki's patch notes: one entry per item with its picture, name,
 * kind and what changed. The name leads to the item's editor at that patch.
 */
export function CatalogPatchNotes({
  kind,
  rows,
  variantId,
  locale,
}: {
  kind: WarehouseKind
  rows: readonly NoteRow[]
  variantId: string
  locale: string
}) {
  const ordered = [...rows].sort(
    (a, b) => catalogChangeRank(a) - catalogChangeRank(b) || a.name.localeCompare(b.name, locale),
  )
  return (
    <div className="@container/catalog-notes min-w-0 pt-3">
      <ul className="grid gap-2 @min-[720px]/catalog-notes:grid-cols-2">
        {ordered.map((row) => (
          <li key={row.id} className="min-w-0">
            <CatalogNote row={row} editor={`/${kind}?item=${row.ownerId}&patch=${variantId}`} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function CatalogNote({ row, editor }: { row: NoteRow; editor: string }) {
  const nameId = useId()
  return (
    <article aria-labelledby={nameId} className="flex h-full min-w-0 items-start gap-3 rounded-xl border bg-card p-3">
      <Link to={editor} tabIndex={-1} aria-hidden className="shrink-0">
        <HeroAsset id={row.iconAssetId} alt="" frameAspectRatio={1} className="size-11 rounded-lg" />
      </Link>
      <div className="grid min-w-0 flex-1 gap-1">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h4 id={nameId} className="text-sm leading-6 font-semibold break-words">
            <Link to={editor} className="hover:underline focus-visible:underline">
              {row.name}
            </Link>
          </h4>
          <CatalogChangeBadges kinds={row.kinds} />
        </header>
        {row.summary ? (
          <p className="type-body" lang={row.actualLocale ?? undefined}>
            {row.summary}
          </p>
        ) : (
          <p className="type-meta">Chưa ghi tóm tắt cho thay đổi này.</p>
        )}
        {row.sourceUrl && (
          <a
            href={row.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex w-fit items-center gap-1 text-xs text-primary hover:underline"
          >
            Nguồn
            <ExternalLink aria-hidden className="size-3" />
          </a>
        )}
      </div>
    </article>
  )
}
