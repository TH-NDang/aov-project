import { Link } from "react-router"
import type { OfficialChannel } from "@aov/community-contracts"
import { RegionMark } from "../../../components/region-mark"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { regionOf } from "../../../lib/live-model"
import { profilePath } from "../../../lib/seo/page-meta"
import { compactCount } from "../model/channel-model"
import "./official-picker.css"

/**
 * The official channels the page is about. With several, pressing one keeps its videos alone and pressing it again
 * brings the others back; the words beside its name open its page. `flags` tells their regions apart.
 */
export function OfficialPicker({
  channels,
  value,
  onChange,
  flags,
}: {
  channels: readonly OfficialChannel[]
  /** The YouTube id of the channel shown alone. */
  value: string | null
  onChange: (channel: string | null) => void
  flags: boolean
}) {
  const { text, languageTag } = useStreamLocale()
  const one = channels.length < 2
  return (
    <ul className="op" aria-label={text("Kênh", "Channels")}>
      {channels.map((row) => {
        const { id, name, avatarUrl, pageCode } = row.channel
        const count = row.subscribers === null ? null : compactCount(row.subscribers, languageTag)
        const words = (
          <>
            <StreamImage src={avatarUrl} name={name} className="op-avatar" />
            <span className="op-words">
              <strong>
                <span>{name}</span>
                {flags && <RegionMark code={regionOf(row)} size={14} />}
              </strong>
              {count && <small>{text(`${count} người đăng ký`, `${count} subscribers`)}</small>}
            </span>
          </>
        )
        return (
          <li key={id} className="op-channel" data-chosen={value === id || undefined}>
            {one ? (
              <span className="op-name">{words}</span>
            ) : (
              <button
                type="button"
                className="op-name"
                aria-pressed={value === id}
                onClick={() => onChange(value === id ? null : id)}
              >
                {words}
              </button>
            )}
            {pageCode && (
              <Link
                className="op-open"
                to={profilePath(pageCode)}
                aria-label={text(`Xem kênh ${name}`, `See the channel ${name}`)}
              >
                {text("Xem kênh", "See channel")}
              </Link>
            )}
          </li>
        )
      })}
    </ul>
  )
}
