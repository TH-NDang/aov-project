import { useQuery } from "@tanstack/react-query"
import type { CommunityProfile } from "@aov/community-contracts"
import { regionOfCountry } from "@aov/community-contracts/qualification"
import { LocalTime } from "@aov/ui/components/local-time"
import { regionKey, regionName } from "../../../components/community-ui"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { feedPicksQuery } from "../../../lib/feed-queries"
import { CHANNELS_PATH } from "../../../lib/people-lists"
import { useNow } from "../../../lib/use-now"
import { silence, type ChannelActivity } from "../model/channel-activity"
import { SuggestChannelButton } from "./channel-suggest"
import { SlidePart } from "./slide-part"
import { VideoCard } from "./video-card"
import "./channel-rest.css"

/** Channels suggested in place of one that rests. */
const PICKS = 10

/** How long a channel has been silent, as words: "8 months", "Over a year". */
export function useSilence() {
  const { text } = useStreamLocale()
  const now = useNow()
  return (since: string) => {
    const silent = silence(since, now)
    if ("months" in silent) return text(`${silent.months} tháng`, `${silent.months} months`)
    return text(`Hơn ${silent.years} năm`, silent.years === 1 ? "Over a year" : `Over ${silent.years} years`)
  }
}

/**
 * Says that a channel rests: since when it is silent, or that it makes videos about another game now. A reader who knows
 * where its owner is now can tell.
 */
export function ChannelRestNote({
  profile,
  activity: { state, since, otherGame },
}: {
  profile: CommunityProfile
  activity: ChannelActivity
}) {
  const { text, languageTag } = useStreamLocale()
  const silent = useSilence()
  const day = since && (
    <LocalTime value={since} format={{ day: "numeric", month: "numeric", year: "numeric" }} locale={languageTag} />
  )
  return (
    <div className="chr-note">
      <span className="chr-moon">
        <StreamIcon name="moon" size={20} />
      </span>
      <p>
        <strong>
          {state === "elsewhere" || !since
            ? text("Dạo này kênh làm về trò chơi khác", "The channel makes videos about another game now")
            : text(`${silent(since)} nay kênh chưa đăng video`, `${silent(since)} without a new video on this channel`)}
        </strong>
        {day && (
          <span>
            {state === "elsewhere"
              ? text("Video Liên Quân gần nhất: ", "Last video about Arena of Valor: ")
              : otherGame
                ? text("Video gần nhất, về trò chơi khác: ", "Last video, about another game: ")
                : text("Video gần nhất: ", "Last video: ")}
            {day}
          </span>
        )}
      </p>
      <div className="chr-action">
        <SuggestChannelButton profile={profile}>{text("Họ có kênh khác?", "Another channel?")}</SuggestChannelButton>
      </div>
    </div>
  )
}

/** In place of the videos of a player or a creator whose page has no channel: the way to tell one. */
export function MissingChannel({ profile }: { profile: CommunityProfile }) {
  const { text } = useStreamLocale()
  return (
    <div className="chr-note" data-short="">
      <span className="chr-moon">
        <StreamIcon name="play" size={18} />
      </span>
      <p>
        <strong>{text("Trang chưa có kênh YouTube", "No YouTube channel on this page yet")}</strong>
      </p>
      <div className="chr-action">
        <SuggestChannelButton profile={profile}>{text("Góp ý kênh", "Suggest one")}</SuggestChannelButton>
      </div>
    </div>
  )
}

/**
 * What to watch instead of a channel that rests: one video of each creator and player of its region who still
 * publishes. Beside a player or a team, players come first.
 */
export function RegionPicks({ profile }: { profile: CommunityProfile }) {
  const { text, languageTag } = useStreamLocale()
  const country = regionKey(profile.content?.country)
  // Hong Kong plays with Taiwan, so its readers watch the same channels.
  const region = country && regionOfCountry(country) === "TW" ? "TW" : country
  const picks = useQuery(feedPicksQuery({ region: region || undefined, size: 48 }))
  const competes = profile.kind === "PLAYER" || profile.kind === "TEAM"
  const isPlayer = (kind: string | null | undefined) => Number((kind === "PLAYER") === competes)
  const videos = (picks.data?.items ?? [])
    .filter(({ channel }) => channel.pageId !== profile.id)
    .sort((a, b) => isPlayer(b.channel.pageKind) - isPlayer(a.channel.pageKind))
    .slice(0, PICKS)
  if (!videos.length) return null
  const name = regionName(region, languageTag)
  return (
    <SlidePart
      className="chr-picks"
      name={
        name
          ? text(`Kênh khác ở ${name} vừa đăng`, `New from other channels in ${name}`)
          : text("Kênh khác vừa đăng", "New from other channels")
      }
      more={{ to: CHANNELS_PATH, label: text("Tất cả kênh", "All channels") }}
      cards="chr-cards"
    >
      {videos.map((video) => (
        <li key={video.id}>
          <VideoCard video={video} by />
        </li>
      ))}
    </SlidePart>
  )
}
