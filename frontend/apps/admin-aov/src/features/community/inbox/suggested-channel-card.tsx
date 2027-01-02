import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { ExternalLink } from "lucide-react"
import { Avatar } from "@aov/ui/components/avatar"
import { LocalTime } from "@aov/ui/components/local-time"
import { ThemedAvatarImage } from "@/components/themed-logo-img"
import { formatNumber } from "@/lib/text"
import { pageApi, pageKeys } from "../api/page-api"
import { channelHandle } from "./inbox-model"
import "./suggested-channel-card.css"

/** Uploads shown, enough to see what the channel is about and when it last posted. */
const UPLOADS = 4
const DAY: Intl.DateTimeFormatOptions = { day: "numeric", month: "numeric", year: "numeric" }
const count = (value: number) => formatNumber(value, { notation: "compact", maximumFractionDigits: 1 })

/** The suggested channel as YouTube tells it: who it is, how large, and its newest uploads with their days. */
export function SuggestedChannelCard({ id, url, pageId }: { id: string; url: string; pageId: string | null }) {
  const read = useQuery({
    queryKey: pageKeys.suggestedChannel(id),
    queryFn: () => pageApi.suggestedChannel(id),
    staleTime: 5 * 60_000,
  })
  const channel = read.data?.channel
  const elsewhere = read.data?.listedOn.filter((page) => page.pageId !== pageId) ?? []
  const facts = [
    channel?.subscriberCount != null && `${count(channel.subscriberCount)}\u00a0người đăng ký`,
    channel?.videoCount != null && `${count(channel.videoCount)}\u00a0video`,
  ].filter(Boolean)
  return (
    <section className="sch" aria-label="Kênh được góp ý">
      <a href={url} target="_blank" rel="noreferrer" className="sch-head">
        {channel?.avatarUrl && (
          <Avatar className="size-11">
            <ThemedAvatarImage url={channel.avatarUrl} />
          </Avatar>
        )}
        <span>
          <strong className="type-section-title">{channel?.title ?? channelHandle(url)}</strong>
          <span className="type-meta">{[channel && channelHandle(url), ...facts].filter(Boolean).join(" · ")}</span>
        </span>
        <ExternalLink aria-hidden className="size-4" />
      </a>
      {read.isPending && <p className="type-body inb-soft">Đang đọc kênh…</p>}
      {(read.isError || (read.data && !channel)) && (
        <p className="type-body inb-soft">Chưa đọc được kênh này. Mở trên YouTube để xem.</p>
      )}
      {channel && !channel.videos.length && <p className="type-body inb-soft">Kênh chưa có video.</p>}
      {channel && channel.videos.length > 0 && (
        <ul>
          {channel.videos.slice(0, UPLOADS).map((video) => (
            <li key={video.id}>
              <span className="type-body">{video.title}</span>
              <span className="type-meta tabular-nums">
                {video.otherGame && "Trò chơi khác · "}
                <LocalTime value={video.publishedAt} format={DAY} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {elsewhere.map((page) => (
        <p key={page.pageId} className="inb-warning type-body">
          Kênh này đã có ở <Link to={`/pages/${page.pageId}`}>{page.name}</Link>
          {!page.published && " (bản nháp)"}.
        </p>
      ))}
    </section>
  )
}
