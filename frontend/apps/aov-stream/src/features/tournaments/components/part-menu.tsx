import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { gamesText, periodName } from "../../../lib/feed-words"
import type { FeedPeriod } from "../../../lib/game-feed"
import { ChoiceMenu } from "./choice-menu"
import "./part-menu.css"

/** The part of a competition something is counted over: all of it, or one of its parts. */
export function PartMenu({
  periods,
  value,
  choose,
}: {
  periods: FeedPeriod[]
  value: string | null
  choose: (key: string | null) => void
}) {
  const { text, languageTag } = useStreamLocale()
  const whole = text("Cả giải", "Whole event")
  const chosen = periods.find(({ key }) => key === value)
  return (
    <ChoiceMenu
      title={text("Tính trong", "Counted over")}
      value={value}
      choices={[
        { key: null as string | null, name: whole },
        ...periods.map((period) => ({
          key: period.key as string | null,
          name: periodName(period, text, languageTag),
          note: gamesText(period.games, text, languageTag),
        })),
      ]}
      onChoose={choose}
    >
      <button type="button" className="tn-part-menu">
        {chosen ? periodName(chosen, text, languageTag) : whole}
        <StreamIcon name="chevronDown" size={14} />
      </button>
    </ChoiceMenu>
  )
}
