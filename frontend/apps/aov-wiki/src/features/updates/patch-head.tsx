import type { ReactNode } from "react"
import { WikiShareButton } from "../../components/wiki-share-button"
import { WikiWayUp } from "../../components/wiki-way-up"
import { usePatchPlaces } from "./use-patch-place"
import "./patch-head.css"

/**
 * The head of a patch page: the way back, the patch's name with its state and the share button beside it, then its
 * facts and when each market got it. It carries no heroes and no art: the heroes stand right under it, sorted by what
 * the patch did to them.
 */
export function PatchHead({
  title,
  up,
  tag,
  facts,
  markets,
  wide,
}: {
  title: string
  /** The section above the patch, which the wide head leads up to. */
  up: { label: string; to: string }
  /** The patch's state, such as the test server mark or "Current". */
  tag?: ReactNode
  facts: ReactNode
  markets?: ReactNode
  wide: boolean
}) {
  const { linkOf } = usePatchPlaces()
  return (
    <header className="wiki-patch-head">
      {wide && <WikiWayUp className="wiki-patch-head-way-up" {...up} />}
      <div className="wiki-patch-head-title">
        <h1>{title}</h1>
        {tag}
        {/* The whole patch, whichever place of it the address names. */}
        <WikiShareButton worded link={() => linkOf(null)} />
      </div>
      <div className="wiki-patch-head-facts">
        {facts}
        {markets}
      </div>
    </header>
  )
}
