import type { KeyboardEvent, Ref } from "react"
import { Link } from "react-router"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import type { SourceCollection } from "./files-api"
import { CATEGORY_LABELS, formatCount, formatStorage } from "./files-format"
import "./collection-list.css"

/** The collections one after another, each kind under its name. */
export function CollectionList({
  collections,
  open,
  beside,
  linkOf,
  list,
  onStep,
}: {
  collections: readonly SourceCollection[]
  open: string
  /** What is opened stands next to the list. */
  beside: boolean
  linkOf: (id: string) => string
  list: Ref<HTMLUListElement>
  onStep: (event: KeyboardEvent) => void
}) {
  return (
    <ul ref={list} className="cll" aria-label="Bộ tệp" onKeyDown={onStep}>
      {collections.map((collection, index) => (
        <li key={collection.id}>
          {collections[index - 1]?.category !== collection.category && (
            <h2 className="cll-kind type-meta">{CATEGORY_LABELS[collection.category]}</h2>
          )}
          <Link
            to={{ search: linkOf(collection.id) }}
            replace={beside}
            state={{ fromList: !beside }}
            data-entry={collection.id}
            aria-current={collection.id === open ? "page" : undefined}
            className="cll-row"
          >
            <span className="type-label truncate">{collection.label}</span>
            <MetaFacts
              className="type-meta"
              oneLine
              facts={[
                !!collection.capturedOn && { key: "captured", value: formatCalendarDate(collection.capturedOn) },
                { key: "files", value: `${formatCount(collection.fileCount)} tệp` },
                { key: "size", value: formatStorage(collection.totalBytes) },
              ]}
            />
          </Link>
        </li>
      ))}
    </ul>
  )
}
