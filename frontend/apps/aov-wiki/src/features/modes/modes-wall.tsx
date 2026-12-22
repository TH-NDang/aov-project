import { Link } from "react-router"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext } from "../../context/wiki-context"
import type { ModeCard } from "./mode-api"
import { ModeMeta } from "./mode-cards"
import { modeMetaFacts } from "@aov/ui/lib/game-mode"
import { ModeArt } from "./mode-ui"
import "./modes-wall.css"

/**
 * A group of modes as a wall of tiles of two sizes: a mode with art takes a wide tile with its art, one without takes a
 * small square with a mark. The grid fills its gaps, so small tiles slot in beside wide ones. Whether a mode is open is
 * not shown: that stays in Admin (the owner's choice, 2026-12-22). A mode with a guide is not here: it leads the page
 * (mode-lead.tsx).
 */
export function ModesWall({ modes }: { modes: ModeCard[] }) {
  return (
    <ul className="wiki-modes-wall">
      {modes.map((mode) => (
        <li key={mode.code} data-size={mode.art ? "wide" : "small"}>
          <WallTile mode={mode} />
        </li>
      ))}
    </ul>
  )
}

function WallTile({ mode }: { mode: ModeCard }) {
  const { href, locale } = useWikiContext()
  const meta = modeMetaFacts(mode, locale).length > 0
  return (
    <Link
      className="wiki-modes-tile"
      data-size={mode.art ? "wide" : "small"}
      to={href(`/modes/${encodeURIComponent(mode.code)}`)}
    >
      {mode.art ? (
        <ModeArt className="wiki-modes-tile-art" image={mode.art} name={mode.name} inCard />
      ) : (
        <span className="wiki-modes-tile-mark" aria-hidden="true">
          <WikiIcon name="mode" size={26} />
        </span>
      )}
      <span className="wiki-modes-tile-text">
        <strong>{mode.name}</strong>
        {mode.art && meta && (
          <small>
            <ModeMeta mode={mode} />
          </small>
        )}
      </span>
    </Link>
  )
}

/** The wall while the modes load: the leading card's place, then a screen of wide tiles. */
export function ModesWallSkeleton() {
  return (
    <div className="wiki-modes-wall" aria-hidden="true">
      <span className="wiki-modes-blank" data-lead="" />
      {Array.from({ length: 6 }, (_, at) => (
        <span key={at} className="wiki-modes-blank" />
      ))}
    </div>
  )
}
