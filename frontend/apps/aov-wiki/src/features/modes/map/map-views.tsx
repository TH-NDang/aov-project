import type { ReactNode } from "react"
import type { Viewer } from "@aov/ui/lib/map-sight"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import { FogButton } from "./map-fog"
import { MOST } from "./map-formation"
import "./map-views.css"

/**
 * What can be laid over the whole map, by a button for each among the tools of the board: the dark of what a side does
 * not see, and the heroes of both sides.
 */
export function MapViews({
  fog,
  onFog,
  teams,
  onTeams,
  children,
}: {
  fog: Viewer | null
  onFog: (fog: Viewer | null) => void
  /** Whether the places of the heroes are open under the board. */
  teams: boolean
  onTeams: (teams: boolean) => void
  children: ReactNode
}) {
  const text = useWikiText()
  const heroes = text("Cắm tướng", "Place heroes")
  return (
    <div className="wiki-map-views">
      <div>
        <FogButton fog={fog} onFog={onFog} />
        <WikiTip title={heroes} line={text(`Mỗi phe tối đa ${MOST} tướng.`, `Up to ${MOST} a side.`)}>
          <button type="button" aria-label={heroes} aria-pressed={teams} onClick={() => onTeams(!teams)}>
            <WikiIcon name="hero" size={22} />
          </button>
        </WikiTip>
      </div>
      {children}
    </div>
  )
}
