import { useId } from "react"
import { Link } from "react-router"
import { regionKey } from "../../../components/community-ui"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { profilePath } from "../../../lib/seo/page-meta"
import type { ChannelState } from "../model/channel-activity"
import { creatorName, type RestingChannel } from "../model/creator-model"
import { RegionFlag } from "./channel-card"
import { useSilence } from "./channel-rest"
import type { Creator } from "./use-creators"
import "./resting-channels.css"

/**
 * The channels that put nothing new out, apart from those to watch: half a year, a year and more, or busy with another
 * game. Each leads to its page and says how long it has been silent.
 */
export function RestingChannels({ channels }: { channels: RestingChannel<Creator>[] }) {
  const { text } = useStreamLocale()
  const silent = useSilence()
  const title = useId()
  if (!channels.length) return null
  const groups: [ChannelState, string][] = [
    ["quiet", text("Từ 6 tháng", "Half a year or more")],
    ["stopped", text("Hơn 1 năm", "Over a year")],
    ["elsewhere", text("Đang làm về trò chơi khác", "Busy with another game")],
  ]
  return (
    <section className="chq" aria-labelledby={title}>
      <h2 id={title}>{text("Lâu chưa đăng video", "No new videos")}</h2>
      {groups.map(([state, name]) => {
        const members = channels.filter(({ activity }) => activity.state === state)
        return (
          members.length > 0 && (
            <div key={state} className="chq-group">
              <h3>
                {name} <small>{members.length}</small>
              </h3>
              <ul>
                {members.map(({ creator, activity }) => (
                  <Channel
                    key={creator.page.id}
                    creator={creator}
                    words={
                      activity.since ? text(`${silent(activity.since)} trước`, `${silent(activity.since)} ago`) : null
                    }
                  />
                ))}
              </ul>
            </div>
          )
        )
      })}
    </section>
  )
}

/** The people with no video to show, which only lead to their pages. */
export function EmptyChannels({ creators }: { creators: Creator[] }) {
  const { text } = useStreamLocale()
  const title = useId()
  if (!creators.length) return null
  return (
    <section className="chq" aria-labelledby={title}>
      <h2 id={title}>{text("Chưa có video", "No videos yet")}</h2>
      <ul>
        {creators.map((creator) => (
          <Channel key={creator.page.id} creator={creator} words={null} />
        ))}
      </ul>
    </section>
  )
}

function Channel({ creator: { page, channel }, words }: { creator: Creator; words: string | null }) {
  const region = regionKey(page.content?.country)
  return (
    <li>
      <Link to={profilePath(page.code)}>
        <StreamImage src={channel?.avatarUrl ?? page.content?.avatarUrl} name={creatorName(page)} />
        <span>
          <strong>
            {creatorName(page)}
            {region && <RegionFlag code={region} />}
          </strong>
          {words && <small>{words}</small>}
        </span>
      </Link>
    </li>
  )
}
