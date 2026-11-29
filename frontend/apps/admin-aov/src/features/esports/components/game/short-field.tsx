import { useMemo, useState } from "react"
import { ExternalLink, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { formatClock } from "@/lib/clock"
import { useTournamentChannel } from "../../data/use-tournament-shorts"
import { shortChoices, shortUrl, type ShortChoice } from "../../model/channel-shorts"
import { youtubeVideoId } from "../../model/vod"

/** Where the Shorts of a match are looked for: the organizer's channel of its tournament, around the match day. */
export type ShortSource = {
  tournamentId: string
  day: number | null
  /** The names of each team, short name first, to tell the Shorts of this match. */
  teams: string[][]
}

const thumb = (videoId: string) => `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`
const DAY = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit" })

function ShortThumb({ videoId, seconds }: { videoId: string; seconds?: number | null }) {
  return (
    <span className="esp-short-thumb">
      <img src={thumb(videoId)} alt="" loading="lazy" />
      {seconds != null && <span className="esp-num">{formatClock(seconds)}</span>}
    </span>
  )
}

/**
 * The Short of a fight: one of the tournament channel's Shorts from around the match, or a pasted link. The channel is
 * read only once the list is opened.
 */
export function ShortField({
  value,
  source,
  onChange,
}: {
  value: string | null
  source: ShortSource
  onChange: (videoId: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [link, setLink] = useState("")
  const pasted = youtubeVideoId(link) ?? (/^[\w-]{11}$/.test(link.trim()) ? link.trim() : null)

  if (value)
    return (
      <div className="esp-short-chosen">
        <ShortThumb videoId={value} />
        <a href={shortUrl(value)} target="_blank" rel="noreferrer" className="esp-num type-meta min-w-0 truncate">
          youtube.com/shorts/{value} <ExternalLink aria-hidden className="inline size-3" />
        </a>
        <Button type="button" size="icon-xs" variant="ghost" aria-label="Bỏ Short này" onClick={() => onChange(null)}>
          <X aria-hidden />
        </Button>
      </div>
    )
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="xs" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="esp-yt" aria-hidden="true" /> {open ? "Đóng danh sách" : "Chọn từ kênh giải"}
        </Button>
        <Input
          value={link}
          onChange={(event) => setLink(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && pasted) {
              event.preventDefault()
              onChange(pasted)
            }
          }}
          placeholder="hoặc dán link Short"
          aria-label="Link Short"
          aria-invalid={!!link.trim() && !pasted}
          className="h-8 min-w-0 flex-1 basis-40"
        />
        {pasted && (
          <Button type="button" size="xs" onClick={() => onChange(pasted)}>
            Dùng link
          </Button>
        )}
      </div>
      {open && <ShortPicker source={source} onPick={onChange} />}
    </div>
  )
}

function ShortPicker({ source, onPick }: { source: ShortSource; onPick: (videoId: string) => void }) {
  const { pending, noOrganizer, channel, error, retry } = useTournamentChannel(source.tournamentId, source.day, true)
  const choices = useMemo(
    () => (channel ? shortChoices(channel.videos, source.day, source.teams) : []),
    [channel, source.day, source.teams],
  )
  const say = (text: string, again?: boolean) => (
    <p className="type-meta">
      {text}{" "}
      {again && (
        <Button type="button" size="xs" variant="link" className="h-auto p-0" onClick={retry}>
          Thử lại
        </Button>
      )}
    </p>
  )
  if (pending) return say("Đang đọc kênh của giải…")
  if (error) return say("Không đọc được kênh của giải.", true)
  if (noOrganizer) return say("Giải chưa có đơn vị tổ chức. Dán link Short ở trên.")
  if (!channel) return say("Trang đơn vị tổ chức chưa có link kênh YouTube. Dán link Short ở trên.")
  return (
    <div className="esp-short-pick">
      <p className="type-meta truncate">
        <b className="text-foreground">{channel.name}</b>
        {source.day !== null && ` · quanh ${DAY.format(source.day)}`}
      </p>
      {choices.length ? (
        <ul className="esp-shorts" aria-label={`Short của ${channel.name}`}>
          {choices.map((choice) => (
            <li key={choice.video.id}>
              <ShortChoiceButton choice={choice} onPick={() => onPick(choice.video.id)} />
            </li>
          ))}
        </ul>
      ) : (
        say("Không thấy Short nào của kênh quanh ngày thi đấu.")
      )}
    </div>
  )
}

function ShortChoiceButton({ choice: { video, match }, onPick }: { choice: ShortChoice; onPick: () => void }) {
  return (
    <button type="button" className="esp-short" onClick={onPick} title={video.title}>
      <ShortThumb videoId={video.id} seconds={video.durationSeconds} />
      {match && <span className="esp-short-match">Đúng trận</span>}
      <span className="esp-short-title">{video.title}</span>
      <span className="esp-num type-meta">{DAY.format(Date.parse(video.publishedAt))}</span>
    </button>
  )
}
