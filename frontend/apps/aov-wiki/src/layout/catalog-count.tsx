import type { ReactNode } from "react"
import "./catalog-count.css"

/**
 * The first line of a library page on a phone, where the header already names the page: how many entries it holds and
 * the version they are read at. It stands over everything the version decides, what it changed and then the list.
 */
export function CatalogCount({
  count,
  unit,
  version,
}: {
  /** Left out while the catalog loads. */
  count?: number
  unit: string
  version: ReactNode
}) {
  return (
    <div className="wiki-catalog-count">
      {!!count && (
        <span>
          <b>{count}</b> {unit}
        </span>
      )}
      {version}
    </div>
  )
}
