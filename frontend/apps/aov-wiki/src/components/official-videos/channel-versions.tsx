import { channelLanguage } from "@aov/ui/lib/player-view"
import { clockLength, type LibraryVideo } from "@aov/ui/lib/video-library"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import "./channel-versions.css"

/**
 * The channels that followed the same player through the same match, each a press away from its own video: who it is,
 * the language it speaks and how long its video runs. Nothing shows for a video only one channel has.
 */
export function ChannelVersions({ video, onSelect }: { video: LibraryVideo; onSelect: (id: string) => void }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  if (!video.versions.length) return null
  // The order stays as the reader moves between them: their own language first, then by the channels' names.
  const order = [video, ...video.versions].sort(
    (left, right) =>
      Number(right.channel.locale === locale) - Number(left.channel.locale === locale) ||
      left.channel.title.localeCompare(right.channel.title) ||
      left.id.localeCompare(right.id),
  )
  return (
    <ul className="wiki-versions" aria-label={text("Chọn kênh", "Choose a channel")}>
      {order.map(({ id, channel, durationSeconds }) => {
        const facts = [channelLanguage(channel.locale, locale), clockLength(durationSeconds)].filter(Boolean)
        return (
          <li key={id}>
            <button type="button" aria-pressed={id === video.id} onClick={() => id !== video.id && onSelect(id)}>
              {channel.avatarUrl && <img src={channel.avatarUrl} alt="" loading="lazy" decoding="async" />}
              <span>
                <strong>{channel.title}</strong>
                {facts.length > 0 && <small>{facts.join(", ")}</small>}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
