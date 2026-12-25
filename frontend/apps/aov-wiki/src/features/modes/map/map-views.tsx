import type { ReactNode } from "react"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import { MOST } from "./map-formation"
import "./map-views.css"

/**
 * What can be laid over the whole map, by a button for each among the tools of the board: the dark where nobody sees,
 * and the heroes of both sides.
 */
export function MapViews({
  fog,
  onFog,
  teams,
  onTeams,
  children,
}: {
  fog: boolean
  onFog: (fog: boolean) => void
  /** Whether the places of the heroes are open under the board. */
  teams: boolean
  onTeams: (teams: boolean) => void
  children: ReactNode
}) {
  const text = useWikiText()
  const [dark, heroes] = [text("Sương mù", "Fog of war"), text("Cắm tướng", "Place heroes")]
  return (
    <div className="wiki-map-views">
      <div>
        <WikiTip title={dark} line={text("Chỗ không phe nào nhìn thấy sẽ tối.", "Dark where neither side sees.")}>
          <button type="button" aria-label={dark} aria-pressed={fog} onClick={() => onFog(!fog)}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" aria-hidden="true">
              <path
                d="M7.2 15.5a3.7 3.7 0 0 1-.3-7.4 5.2 5.2 0 0 1 10-.9 4.2 4.2 0 0 1-.4 8.3ZM5 19h9M17 19h2"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </WikiTip>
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
