import type { ReactNode } from "react"
import { Link } from "react-router"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import "./game-bar.css"

/**
 * Over a list of games, the newest first: a switch between parts of it (`children`) and the way to the finder, where
 * more can be asked of them and their order changed.
 */
export function GameBar({ finder, children }: { finder: string; children?: ReactNode }) {
  const { text } = useStreamLocale()
  return (
    <div className="tn-game-bar">
      {children}
      <Link className="tn-game-bar-more" to={finder}>
        <StreamIcon name="filter" size={16} />
        {text("Lọc thêm", "Filter more")}
      </Link>
    </div>
  )
}
