import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import type { CompetitionMatch } from "../../../lib/match-model"
import { matchSides } from "../../../lib/match-schedule"
import "./bracket-follow.css"

/**
 * The teams of a match of a bracket, each a button that lights its way through the bracket; pressed again, it lets the
 * way go. Pointing at a team shows its way for a moment; this keeps it, and on a phone, where nothing is pointed at, it
 * is how a way is seen at all.
 */
export function PeekFollow({
  entry,
  followed,
  onFollow,
}: {
  entry: CompetitionMatch
  /** The team whose way is kept. */
  followed: string | null
  onFollow: (team: string | null) => void
}) {
  const { text, languageTag } = useStreamLocale()
  const sides = matchSides(entry, languageTag).filter((side) => side.known && side.teamId)
  if (!sides.length) return null
  const label = text("Đường đi trong nhánh", "Way through the bracket")
  return (
    <div className="tn-peek-follow" role="group" aria-label={label}>
      <span>
        <StreamIcon name="bracket" size={14} />
        {text("Xem đường đi", "See the way")}
      </span>
      {sides.map((side) => {
        const on = followed === side.teamId
        return (
          <button
            key={side.side}
            type="button"
            aria-pressed={on}
            title={side.fullName}
            onClick={() => onFollow(on ? null : side.teamId!)}
          >
            <StreamImage src={side.logoUrl} darkSrc={side.logoDarkUrl} logo name={side.name} />
            {side.brief}
          </button>
        )
      })}
    </div>
  )
}
