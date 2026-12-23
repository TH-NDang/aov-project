import type { ReactNode } from "react"
import { VersionHead } from "../../../components/version-head"
import { WikiVersionPicker } from "../../../components/wiki-version-picker"
import { CatalogHeading } from "../../../layout/catalog-heading"
import "./build-head.css"

/**
 * The Build page's head, one line so the board starts right under it: the title, the switch that picks the hero, then
 * the build's own actions and the data version. Phones have the version line of every list first, then the hero and the
 * actions on a line of their own. What is equipped stays on the board alone.
 */
export function BuildHead({
  title,
  wide,
  picker,
  tools,
}: {
  title: string
  wide: boolean
  picker: ReactNode
  tools: ReactNode
}) {
  // Builds are recorded at released versions only.
  if (wide)
    return (
      <CatalogHeading
        title={title}
        tools={picker}
        action={
          <>
            {tools}
            <WikiVersionPicker appearance="pill" />
          </>
        }
        // The build's own tools carry the share button, as the link they share holds the build.
        share={false}
      />
    )
  return (
    <div className="wiki-build-head">
      <VersionHead />
      <div className="wiki-build-head-row">
        {picker}
        {tools}
      </div>
    </div>
  )
}
