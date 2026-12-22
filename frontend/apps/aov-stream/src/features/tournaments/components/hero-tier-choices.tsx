import type { Lane } from "@aov/community-contracts"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { gamesText, laneName, periodName } from "../../../lib/feed-words"
import type { FeedPeriod } from "../../../lib/game-feed"
import { ChoiceMenu } from "./choice-menu"
import { ChoiceTrack } from "./choice-track"
import "./hero-tier-choices.css"

/** The part of the competition whose tiers are shown: all of it, or one of its parts. */
function PartMenu({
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
      <button type="button" className="tn-tier-part">
        {chosen ? periodName(chosen, text, languageTag) : whole}
        <StreamIcon name="chevronDown" size={14} />
      </button>
    </ChoiceMenu>
  )
}

/** The lane whose heroes are shown: marks side by side, or a menu on a phone. */
function LanePick({
  lanes,
  value,
  choose,
}: {
  lanes: Lane[]
  value: Lane | null
  choose: (lane: Lane | null) => void
}) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const all = text("Mọi đường", "All lanes")
  if (!compact)
    return (
      <ChoiceTrack
        label={text("Đường", "Lane")}
        size="small"
        value={value}
        onChoose={(lane: Lane | null) => choose(lane === value ? null : lane)}
        choices={[
          { key: null, name: all },
          ...lanes.map((lane) => ({
            key: lane,
            name: <HeroLaneIcon lane={lane} size={17} />,
            label: laneName(lane, text),
            title: laneName(lane, text),
          })),
        ]}
      />
    )
  return (
    <ChoiceMenu
      title={text("Đường", "Lane")}
      value={value}
      choices={[
        { key: null as Lane | null, name: all, mark: null },
        ...lanes.map((lane) => ({
          key: lane as Lane | null,
          name: laneName(lane, text),
          mark: <HeroLaneIcon lane={lane} size={18} />,
        })),
      ]}
      onChoose={choose}
    >
      <button type="button" className="tn-tier-part">
        {value && <HeroLaneIcon lane={value} size={15} />}
        {value ? laneName(value, text) : all}
        <StreamIcon name="chevronDown" size={14} />
      </button>
    </ChoiceMenu>
  )
}

/** What the board of tiers shows, beside its heading: the heroes of one lane, the games of one part. */
export function TierChoices({
  lanes,
  lane,
  chooseLane,
  periods,
  period,
  choosePeriod,
}: {
  lanes: Lane[]
  lane: Lane | null
  chooseLane: (lane: Lane | null) => void
  periods: FeedPeriod[]
  period: string | null
  choosePeriod: (key: string | null) => void
}) {
  return (
    <div className="tn-tier-choices">
      {lanes.length > 1 && <LanePick lanes={lanes} value={lane} choose={chooseLane} />}
      {periods.length > 1 && <PartMenu periods={periods} value={period} choose={choosePeriod} />}
    </div>
  )
}
