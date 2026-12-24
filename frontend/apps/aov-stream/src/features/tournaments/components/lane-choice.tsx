import { useNavigate } from "react-router"
import type { Lane } from "@aov/community-contracts"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { laneName } from "../../../lib/feed-words"
import { ChoiceMenu } from "./choice-menu"
import { ChoiceTrack } from "./choice-track"
import "./lane-choice.css"

type Props = {
  /** The lanes to choose from; every lane stands before them. */
  lanes: Lane[]
  lane: Lane | null
  /** The address of the list narrowed to a lane, or to none. */
  href: (lane: Lane | null) => string
}

/** The lanes as their marks; the lane in use lets go when pressed again. */
function LaneTrack({ lanes, lane, href }: Props) {
  const { text } = useStreamLocale()
  return (
    <ChoiceTrack
      label={text("Đường", "Lane")}
      replace
      value={lane}
      choices={[
        { key: null, name: text("Mọi đường", "All lanes"), to: href(null) },
        ...lanes.map((item) => ({
          key: item,
          name: <HeroLaneIcon lane={item} size={20} />,
          label: laneName(item, text),
          title: laneName(item, text),
          to: href(lane === item ? null : item),
        })),
      ]}
    />
  )
}

/** On a phone the lanes are a menu named by the one in use. */
function LaneMenu({ lanes, lane, href }: Props) {
  const { text } = useStreamLocale()
  const navigate = useNavigate()
  const all = text("Mọi đường", "All lanes")
  return (
    <ChoiceMenu
      title={text("Đường", "Lane")}
      value={lane}
      choices={[
        { key: null, name: all, mark: null },
        ...lanes.map((item) => ({
          key: item,
          name: laneName(item, text),
          mark: <HeroLaneIcon lane={item} size={18} />,
        })),
      ]}
      onChoose={(item) => void navigate(href(item), { replace: true })}
    >
      <button type="button" className="tn-lane-choice">
        {lane && <HeroLaneIcon lane={lane} size={16} />}
        {lane ? laneName(lane, text) : all}
        <StreamIcon name="chevronRight" size={14} />
      </button>
    </ChoiceMenu>
  )
}

/** The lane a list is narrowed to: a row of marks on a wide screen, a menu on a phone. */
export function LaneChoice(props: Props) {
  return usePageLayout() === "compact" ? <LaneMenu {...props} /> : <LaneTrack {...props} />
}
