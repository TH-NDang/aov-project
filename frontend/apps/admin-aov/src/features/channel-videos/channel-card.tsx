import { CircleAlert, CircleCheck, CirclePause, ExternalLink, ListFilter, Loader2, RefreshCw } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { LocalTime } from "@aov/ui/components/local-time"
import { Switch } from "@aov/ui/components/switch"
import { confirmAction } from "@/components/confirm-dialog"
import { ThemedLogoImg } from "@/components/themed-logo-img"
import { formatNumber } from "@/lib/text"
import type { ChannelEdit, LibraryChannelState } from "./channel-videos-api"
import { KIND_NAMES, readingError } from "./channel-videos-model"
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
 * went, and the switches that decide whether it is read, whether its new uploads show at once and whether it is an
 * official channel or a creator's (ADR-057).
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
  onChange: (edit: ChannelEdit) => void
}) {
  const health = !channel.enabled ? "off" : channel.lastError ? "failing" : "ok"
  const { label: healthLabel, Icon: HealthIcon } = HEALTH[health]
  const counts = channel.counts
  const backlog = channel.videosDone && channel.shortsDone
  const youtube = `https://www.youtube.com/channel/${encodeURIComponent(channel.channelId)}`
  const official = channel.kind === "OFFICIAL"
  const switchKind = async () => {
    const kind = official ? "CREATOR" : "OFFICIAL"
    const confirmed = await confirmAction({
      title: official
        ? `Chuyển ${channel.title} thành kênh nhà sáng tạo?`
        : `Chuyển ${channel.title} thành kênh chính thức?`,
      description: official
        ? "Video đang hiện chuyển sang tab Mẹo hay. Lần đọc sau chỉ lấy video mẹo về tướng."
        : "Video đang hiện chuyển sang các tab chính thức. Lần đọc sau lấy mọi video.",
      confirmLabel: "Chuyển",
    })
    if (confirmed) onChange({ enabled: channel.enabled, autoPublish: channel.autoPublish, kind })
  }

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
          <p className="type-meta flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
            <span className="cv-channel-state" data-health={health}>
              <HealthIcon aria-hidden className="size-3" />
              {healthLabel}
            </span>
            <span className="cv-channel-kind" data-kind={channel.kind.toLowerCase()}>
              {KIND_NAMES[channel.kind]}
            </span>
            <span className="min-w-0 truncate">{channel.handle ?? channel.channelId}</span>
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
        <label className="cv-channel-switch">
          <Switch checked={official} disabled={!canPublish} onCheckedChange={() => void switchKind()} />
          <span className="type-body">Chính thức</span>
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
