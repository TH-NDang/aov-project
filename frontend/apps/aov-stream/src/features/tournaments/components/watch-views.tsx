import { StreamIcon, type StreamIconName } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import "./watch-views.css"

/** What the companion shows of the game: who played what, or how its teamfights went. */
export type RoomView = "LINEUP" | "FIGHTS"

/**
 * Chooses what the companion shows of the game; `fights` is how many teamfights the game has. Its signs stand in for
 * the words where the companion is too narrow for them.
 */
export function WatchViews({
  view,
  fights,
  onView,
}: {
  view: RoomView
  fights: number
  onView: (view: RoomView) => void
}) {
  const { text } = useStreamLocale()
  const option = (own: RoomView, icon: StreamIconName, name: string, count?: number) => (
    <button type="button" aria-pressed={view === own} onClick={() => onView(own)}>
      <StreamIcon name={icon} size={18} />
      <span>{name}</span>
      {!!count && <small>{count}</small>}
    </button>
  )
  return (
    <div className="tn-room-views" role="group" aria-label={text("Xem gì của ván", "What to see of the game")}>
      {option("LINEUP", "users", text("Đội hình", "Lineups"))}
      {option("FIGHTS", "sword", text("Giao tranh", "Fights"), fights)}
    </div>
  )
}
