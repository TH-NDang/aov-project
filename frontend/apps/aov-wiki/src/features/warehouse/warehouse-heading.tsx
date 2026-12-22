import type { ReactNode } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useWikiText } from "../../context/wiki-context"
import type { WarehouseKind } from "../../lib/warehouse-types"
import { CatalogHeading } from "../../layout/catalog-heading"
import "./warehouse-heading.css"

/** The word that counts the entries of each part of the armory. */
const UNITS: Record<WarehouseKind, [string, string]> = {
  items: ["trang bị", "items"],
  arcana: ["ngọc", "arcana"],
  spells: ["phụ trợ", "talents"],
  enchantments: ["phù hiệu", "enchantments"],
}

/**
 * The head of an armory page: the part's name, how many entries it holds, the part's own choices where it has few, and
 * the data version at the end of the line. A phone's header already names the part, so there the line holds the count
 * and the version, above the filters.
 */
export function WarehouseHeading({
  kind,
  title,
  count,
  version,
  tools,
  filter,
  entryOpen = false,
}: {
  kind: WarehouseKind
  title: string
  /** The address names one entry, whose panel then carries the page's h1. */
  entryOpen?: boolean
  /** Entries on screen; left out while the catalog loads. */
  count?: number
  version?: ReactNode
  /** A short row of choices beside the name, on wide screens only. */
  tools?: ReactNode
  /** The button of a filter, before the version, on wide screens only. */
  filter?: ReactNode
}) {
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  if (!wide)
    return (
      <div className="wiki-warehouse-count">
        {!!count && (
          <span>
            <b>{count}</b> {text(...UNITS[kind])}
          </span>
        )}
        {version}
      </div>
    )
  return (
    <CatalogHeading
      title={title}
      count={count || undefined}
      tools={tools}
      action={
        <>
          {filter}
          {version}
        </>
      }
      titleIsHeading={!entryOpen}
    />
  )
}
