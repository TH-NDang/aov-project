import type { ReactNode } from "react"
import { WikiShareButton } from "../../components/wiki-share-button"
import { WikiWayUp } from "../../components/wiki-way-up"
import { usePatchPlaces } from "./use-patch-place"
import "./patch-head.css"

/**
 * The head of a patch page: the way back, the patch's name with its state, and the share button at the far end of that
 * line; then its facts, the regions that got it among them. It carries no heroes and no art: the overview stands right
 * under it, with everything the patch changed.
 */
export function PatchHead({
  title,
  up,
  tag,
  facts,
  wide,
}: {
  title: string
  /** The section above the patch, which the wide head leads up to. */
  up: { label: string; to: string }
  /** The patch's state, such as the test server mark or "Current". */
  tag?: ReactNode
  facts: ReactNode
  wide: boolean
}) {
  const { linkOf } = usePatchPlaces()
  return (
    <header className="wiki-patch-head">
      {wide && <WikiWayUp className="wiki-patch-head-way-up" {...up} />}
      <div className="wiki-patch-head-title">
        <h1>{title}</h1>
        {tag}
      </div>
      <div className="wiki-patch-head-share">
        {/* The whole patch, whichever part of it is open. */}
        <WikiShareButton worded={wide} link={() => linkOf(null)} />
      </div>
      <div className="wiki-patch-head-facts">{facts}</div>
    </header>
  )
}
