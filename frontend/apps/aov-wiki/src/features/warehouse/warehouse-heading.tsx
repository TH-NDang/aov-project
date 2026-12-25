import type { ReactNode } from "react"
import { CatalogHeading } from "../../layout/catalog-heading"

/**
 * The head of an armory page on a wide screen: the part's name, how many entries it holds, the part's own choices where
 * it has few, and the data version at the end of the line. A phone's header already names the part, so there the page
 * opens on its version (VersionHead).
 */
export function WarehouseHeading({
  title,
  count,
  version,
  tools,
  filter,
  entryOpen = false,
}: {
  title: string
  /** The address names one entry, whose panel then carries the page's h1. */
  entryOpen?: boolean
  /** Entries on screen; left out while the catalog loads. */
  count?: number
  version?: ReactNode
  /** A short row of choices beside the name. */
  tools?: ReactNode
  /** The button of a filter, before the version. */
  filter?: ReactNode
}) {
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
      // An open entry shares itself from its own bar, so the list's line leaves the button out then.
      share={!entryOpen}
    />
  )
}
