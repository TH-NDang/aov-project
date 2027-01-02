import { CircleAlert, CircleCheck, CirclePause, ExternalLink, ListFilter, Loader2, RefreshCw } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { LocalTime } from "@aov/ui/components/local-time"
import { Switch } from "@aov/ui/components/switch"
import { ThemedLogoImg } from "@/components/themed-logo-img"
import { formatNumber } from "@/lib/text"
import type { LibraryChannelState } from "./channel-videos-api"
import { readingError } from "./channel-videos-model"
import "./channel-card.css"

const SHORT: Intl.DateTimeFormatOptions = { dateStyle: "short", timeStyle: "short" }

/** How the reading of a channel goes, in one word with its icon. */
const HEALTH = {
  ok: { label: "Đang đọc", Icon: CircleCheck },
  failing: { label: "Lỗi", Icon: CircleAlert },
  off: { label: "Tắt", Icon: CirclePause },
} as const

/**
 * One channel the library reads: what of it is on the Wiki, how far its back catalogue came in, how the last reading
 * went, and the two switches that decide whether it is read and whether its new uploads show at once.
 */
export function ChannelCard({
  channel,
  canPublish,
  filtering,
  syncing,
  onFilter,
  onSync,
  onChange,
}: {
  channel: LibraryChannelState
  canPublish: boolean
  /** The list below shows this channel only. */
  filtering: boolean
  syncing: boolean
  onFilter: () => void
  onSync: () => void
  onChange: (edit: { enabled: boolean; autoPublish: boolean }) => void
}) {
  const health = !channel.enabled ? "off" : channel.lastError ? "failing" : "ok"
  const { label: healthLabel, Icon: HealthIcon } = HEALTH[health]
  const counts = channel.counts
  const backlog = channel.videosDone && channel.shortsDone
  const youtube = `https://www.youtube.com/channel/${encodeURIComponent(channel.channelId)}`

  return (
    <li className="cv-channel" data-health={health} data-filtering={filtering || undefined}>
      <div className="cv-channel-head">
        <ThemedLogoImg
          url={channel.avatarUrl}
          className="cv-channel-avatar"
          fallback={
            <span aria-hidden className="cv-channel-avatar">
              {channel.title.slice(0, 1)}
            </span>
          }
        />
        <div className="min-w-0 flex-1">
          <p className="type-label truncate">{channel.title}</p>
          <p className="type-meta flex min-w-0 items-center gap-1.5">
            <span className="cv-channel-state" data-health={health}>
              <HealthIcon aria-hidden className="size-3" />
              {healthLabel}
            </span>
            <span className="truncate">{channel.handle ?? channel.channelId}</span>
          </p>
        </div>
        <Button
          type="button"
          size="icon-sm"
          variant={filtering ? "secondary" : "ghost"}
          aria-pressed={filtering}
          aria-label={`Chỉ xem video của ${channel.title}`}
          title="Chỉ kênh này"
          onClick={onFilter}
        >
          <ListFilter className="size-4" />
        </Button>
        <Button asChild size="icon-sm" variant="ghost">
          <a
            href={youtube}
            target="_blank"
            rel="noreferrer"
            aria-label={`Mở ${channel.title} trên YouTube`}
            title="YouTube"
          >
            <ExternalLink className="size-4" />
          </a>
        </Button>
      </div>

      <dl className="cv-channel-counts">
        <div>
          <dt>Video</dt>
          <dd>{formatNumber(counts.videos)}</dd>
        </div>
        <div>
          <dt>Shorts</dt>
          <dd>{formatNumber(counts.shorts)}</dd>
        </div>
        <div data-muted={!counts.hidden || undefined}>
          <dt>Ẩn</dt>
          <dd>{formatNumber(counts.hidden)}</dd>
        </div>
        <div data-muted={!counts.drafts || undefined}>
          <dt>Nháp</dt>
          <dd>{formatNumber(counts.drafts)}</dd>
        </div>
      </dl>

      <div className="type-meta grid gap-0.5">
        {channel.lastError && <p className="cv-channel-failure">{readingError(channel.lastError)}</p>}
        <p>
          {channel.checkedAt ? (
            <>
              Đọc lúc <LocalTime value={channel.checkedAt} format={SHORT} />
            </>
          ) : (
            "Chưa đọc lần nào."
          )}
          {counts.lives > 0 && `, ${formatNumber(counts.lives)} buổi phát trực tiếp`}
        </p>
        {channel.scope === "PLAYER_VIEW" && <p>Chỉ lấy video góc nhìn tuyển thủ.</p>}
        <p>
          {backlog
            ? "Đã lấy hết video cũ."
            : `Đang lấy dần ${[!channel.videosDone && "video", !channel.shortsDone && "Shorts"].filter(Boolean).join(" và ")} cũ.`}
        </p>
      </div>

      <div className="cv-channel-switches">
        <label className="cv-channel-switch">
          <Switch
            checked={channel.enabled}
            disabled={!canPublish}
            onCheckedChange={(enabled) => onChange({ enabled, autoPublish: channel.autoPublish })}
          />
          <span className="type-body">Đọc kênh</span>
        </label>
        <label className="cv-channel-switch">
          <Switch
            checked={channel.autoPublish}
            disabled={!canPublish}
            onCheckedChange={(autoPublish) => onChange({ enabled: channel.enabled, autoPublish })}
          />
          <span className="type-body">Tự hiện</span>
        </label>
        {canPublish && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="ml-auto"
            disabled={syncing || !channel.enabled}
            onClick={onSync}
          >
            {syncing ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} Lấy ngay
          </Button>
        )}
      </div>
    </li>
  )
}
