import type { ReactNode } from "react"
import { Link } from "react-router"
import { useWikiContext, useWikiText, type WikiPatch } from "../context/wiki-context"
import { usePatchNotesPath } from "./patch-changes-row"
import { WikiIcon } from "./wiki-icon"
import { WikiVersionPicker } from "./wiki-version-picker"
import "./version-head.css"

/**
 * The first line of a list page on a phone, where the header already names the page: the version it is read at, by its
 * day and how long ago that was, and the way to the version's notes. A press on the version opens the others. What the
 * version changed stands right under it without a title of its own, then the filters and the list.
 */
export function VersionHead({
  changedVariants,
  optionDetail,
  testBuilds,
  action,
}: {
  changedVariants?: ReadonlySet<string>
  optionDetail?: (patch: WikiPatch) => ReactNode
  /** The patches on the test server that change what the page lists, which the menu offers. */
  testBuilds?: readonly WikiPatch[]
  /** The page's own button at the end of the line, such as the one that shares it. */
  action?: ReactNode
}) {
  const { href } = useWikiContext()
  const text = useWikiText()
  const notes = usePatchNotesPath()
  return (
    <div className="wiki-version-head">
      <WikiVersionPicker
        changedVariants={changedVariants}
        appearance="title"
        optionDetail={optionDetail}
        testBuilds={testBuilds}
      />
      {notes && (
        <Link className="wiki-version-head-notes" to={href(notes)}>
          {text("Ghi chú", "Notes")}
          <WikiIcon name="arrow" size={16} />
        </Link>
      )}
      {action}
    </div>
  )
}
