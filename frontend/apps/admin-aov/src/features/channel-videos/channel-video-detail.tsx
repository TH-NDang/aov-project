import { useState } from "react"
import { CalendarDays, Clock3, ExternalLink, Eye, EyeOff, RotateCcw, Tv, Unlink } from "lucide-react"
import { Badge } from "@aov/ui/components/badge"
import { Button } from "@aov/ui/components/button"
import { LocalTime } from "@aov/ui/components/local-time"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { playedTeams } from "@aov/ui/lib/player-view"
import {
  LIBRARY_CATEGORIES,
  libraryCategoryName,
  libraryThumbnail,
  libraryWatchUrl,
  type LibraryCategory,
  type LibraryStatus,
} from "@aov/ui/lib/video-library"
import { NativeSelect } from "@/components/native-select"
import { QueueFoot } from "@/components/work-queue/queue-foot"
import { publicSite } from "@/features/community/api/page-api"
import { VideoStill } from "@/features/videos/video-still"
import { formatClock } from "@/lib/clock"
import { formatNumber } from "@/lib/text"
import type { ChannelVideoTags } from "./channel-video-steps"
import type { ChannelVideo } from "./channel-videos-api"
import { FORM_NAMES } from "./channel-videos-model"
import { HeroTags } from "./hero-tags"
import type { LibraryHeroes } from "./use-library-heroes"

const DAY: Intl.DateTimeFormatOptions = { dateStyle: "short" }
const ICON = "size-3.5"

/**
 * The open video of an official channel, watched in place, with what its title was read as. Among the videos that still
 * need a hero the choice is made first and Enter saves it; elsewhere a choice is saved at once.
 */
export function ChannelVideoDetail({
  video,
  heroes,
  tagging,
  canEdit,
  canPublish,
  onTags,
  onTagged,
  onStatus,
}: {
  video: ChannelVideo
  heroes: LibraryHeroes
  /** The list holds the videos that still need a hero. */
  tagging: boolean
  canEdit: boolean
  canPublish: boolean
  onTags: (tags: ChannelVideoTags) => void
  /** The heroes chosen while `tagging`; none when the video is about no hero. */
  onTagged: (heroIds: string[]) => void
  onStatus: (status: LibraryStatus) => void
}) {
  const [picked, setPicked] = useState<string[] | null>(null)
  const suggested = tagging ? heroes.suggest(video.title) : []
  const chosen = tagging ? (picked ?? suggested) : video.heroIds
  const form = video.form === "SHORT" ? "SHORT" : "VIDEO"
  const url = libraryWatchUrl({ id: video.youtubeId, form })
  const shown = video.status === "PUBLISHED"
  const hide = { label: "Ẩn", disabled: !canPublish, onClick: () => onStatus("HIDDEN") }

  return (
    <>
      <div className="que-detail-body">
        <VideoStill
          video={{ url, provider: "YOUTUBE", providerVideoId: video.youtubeId, startSeconds: 0 }}
          title={video.title}
          tall={form === "SHORT" ? libraryThumbnail(video.youtubeId, "tall") : undefined}
        />
        <h2 className="type-section-title text-pretty">{video.title}</h2>
        {(video.form === "LIVE" || video.goneAt) && (
          <div className="flex flex-wrap gap-2">
            {video.form === "LIVE" && <Badge variant="outline">{FORM_NAMES.LIVE}</Badge>}
            {video.goneAt && <Badge variant="destructive">Đã gỡ khỏi YouTube</Badge>}
          </div>
        )}
        <MetaFacts
          className="type-body"
          facts={[
            { label: "Kênh", value: video.channelTitle, icon: <Tv className={ICON} /> },
            {
              label: "Ngày đăng",
              value: <LocalTime value={video.publishedAt} format={DAY} />,
              icon: <CalendarDays className={ICON} />,
            },
            video.durationSeconds && {
              label: "Dài",
              value: formatClock(video.durationSeconds),
              icon: <Clock3 className={ICON} />,
            },
            video.viewCount != null && {
              label: "Lượt xem",
              value: `${formatNumber(video.viewCount, { notation: "compact", maximumFractionDigits: 1 })} lượt xem`,
              icon: <Eye className={ICON} />,
            },
          ]}
        />
        <dl className="que-facts" data-fields>
          <dt>Tướng</dt>
          <dd>
            <HeroTags
              heroes={heroes}
              value={chosen}
              disabled={!canEdit}
              onChange={(heroIds) => (tagging ? setPicked(heroIds) : onTags({ heroIds }))}
            />
            {!picked && suggested.length > 0 && <p className="type-meta mt-1.5">Theo tên trang phục trong tiêu đề</p>}
          </dd>
          <dt>Loại</dt>
          <dd>
            <NativeSelect
              aria-label="Loại video"
              value={video.category}
              disabled={!canEdit}
              onChange={(event) => onTags({ category: event.target.value as LibraryCategory })}
            >
              {LIBRARY_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {libraryCategoryName(category, "vi-VN")}
                </option>
              ))}
            </NativeSelect>
          </dd>
          {video.playerView && (
            <>
              <dt>Trận</dt>
              <dd>
                <FollowedMatch video={video} onUnlink={canEdit ? () => onTags({ unlinked: true }) : undefined} />
              </dd>
            </>
          )}
        </dl>
      </div>
      <QueueFoot
        main={
          tagging
            ? { label: "Gắn", disabled: !canEdit || !chosen.length, onClick: () => onTagged(chosen) }
            : shown
              ? undefined
              : { label: "Hiện", disabled: !canPublish, onClick: () => onStatus("PUBLISHED") }
        }
        skip={
          tagging
            ? { label: "Không có tướng", disabled: !canEdit, onClick: () => onTagged([]) }
            : video.status === "HIDDEN"
              ? undefined
              : hide
        }
      >
        {tagging && (
          <Button type="button" variant="ghost" disabled={hide.disabled} onClick={hide.onClick}>
            <EyeOff aria-hidden /> {hide.label}
          </Button>
        )}
        {!tagging && canEdit && (video.categoryByEditor || video.heroesByEditor || video.matchByEditor) && (
          <Button
            type="button"
            variant="ghost"
            title="Trả loại, tướng và trận về như đọc từ tiêu đề và các ván kênh ghi trong mô tả"
            onClick={() => onTags({ automatic: true })}
          >
            <RotateCcw aria-hidden /> Theo tiêu đề
          </Button>
        )}
        <Button asChild variant="ghost" size="icon">
          <a href={url} target="_blank" rel="noreferrer" aria-label="Mở trên YouTube" title="Mở trên YouTube">
            <ExternalLink aria-hidden />
          </a>
        </Button>
      </QueueFoot>
    </>
  )
}

/** Whom a player's-view video follows and through which match, as the service worked it out, and the way to undo that. */
function FollowedMatch({ video, onUnlink }: { video: ChannelVideo; onUnlink?: () => void }) {
  const followed = video.playerMatch
  if (!followed)
    return (
      <p className="text-muted-foreground">
        {video.matchByEditor ? "Đã bỏ nối với tuyển thủ và trận." : "Chưa chắc là tuyển thủ nào."}
      </p>
    )
  const { playerName, match } = followed
  const teams = match && playedTeams(match, "vi-VN")
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="type-label">
          {playerName}
          {match && (
            <>
              {", "}
              <a
                href={`${publicSite}/matches/${match.seriesId}`}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4"
              >
                {teams ?? "xem trận"}
              </a>
            </>
          )}
        </p>
        <p className="type-meta">
          {match ? (
            <>
              {match.competitionName}
              {match.games.length > 0 && `, ván ${match.games.join(", ")}`},{" "}
              <LocalTime value={match.playedAt} format={DAY} />
            </>
          ) : (
            "Chưa chắc là trận nào."
          )}
        </p>
      </div>
      {onUnlink && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          title="Video không phải của người hoặc trận này"
          onClick={onUnlink}
        >
          <Unlink aria-hidden /> Bỏ nối
        </Button>
      )}
    </div>
  )
}
