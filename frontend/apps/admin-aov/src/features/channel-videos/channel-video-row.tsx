import { useState } from "react"
import { CalendarDays, Eye, EyeOff, Play, Plus, RotateCcw, Tv, X } from "lucide-react"
import { Badge } from "@aov/ui/components/badge"
import { Button } from "@aov/ui/components/button"
import { Checkbox } from "@aov/ui/components/checkbox"
import { LocalTime } from "@aov/ui/components/local-time"
import {
  LIBRARY_CATEGORIES,
  libraryCategoryName,
  libraryThumbnail,
  libraryWatchUrl,
  type LibraryCategory,
} from "@aov/ui/lib/video-library"
import { NativeSelect } from "@/components/native-select"
import { formatClock } from "@/lib/clock"
import type { PublicHero } from "@/lib/public-heroes"
import { formatNumber } from "@/lib/text"
import type { ChannelVideo, ChannelVideoEdit } from "./channel-videos-api"
import { FORM_NAMES, STATUS_NAMES } from "./channel-videos-model"
import { HeroFace, HeroPicker } from "./hero-picker"
import "./channel-video-row.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"

const DAY: Intl.DateTimeFormatOptions = { dateStyle: "short" }
/** The server keeps at most this many heroes on one video. */
const MAX_HEROES = 10

/**
 * One video of an official channel with what the title reading guessed: its category and heroes, which an editor
 * corrects in place, and whether the Wiki shows it.
 */
export function ChannelVideoRow({
  video,
  heroes,
  heroesById,
  canEdit,
  canPublish,
  selected,
  busy,
  onSelect,
  onEdit,
  onPreview,
}: {
  video: ChannelVideo
  heroes: readonly PublicHero[]
  heroesById: ReadonlyMap<string, PublicHero>
  canEdit: boolean
  canPublish: boolean
  selected: boolean
  busy: boolean
  onSelect: (selected: boolean) => void
  onEdit: (edit: ChannelVideoEdit) => void
  onPreview: () => void
}) {
  const form = video.form.toLowerCase()
  const [still, setStill] = useState(() => libraryThumbnail(video.youtubeId, video.form === "SHORT" ? "tall" : "mq"))
  const byEditor = video.categoryByEditor || video.heroesByEditor
  const shown = video.status === "PUBLISHED"
  const toggleHero = (hero: PublicHero) => {
    // Each change carries the version it was made on, so a second tick waits for the first to be saved.
    if (busy) return
    const heroIds = video.heroIds.includes(hero.id)
      ? video.heroIds.filter((id) => id !== hero.id)
      : [...video.heroIds, hero.id].slice(0, MAX_HEROES)
    onEdit({ heroIds })
  }

  return (
    <li
      className="cv-video"
      data-form={form}
      data-status={video.status.toLowerCase()}
      data-selected={selected || undefined}
    >
      <div className="cv-video-media">
        <button type="button" className="cv-video-thumb" aria-label={`Xem ${video.title}`} onClick={onPreview}>
          <img
            src={still}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setStill(libraryThumbnail(video.youtubeId, "hq"))}
          />
          <span className="cv-video-play" aria-hidden>
            <Play className="size-4 fill-current" />
          </span>
          {video.durationSeconds ? <span className="cv-video-length">{formatClock(video.durationSeconds)}</span> : null}
        </button>
        {canPublish && (
          <Checkbox
            className="cv-video-check"
            checked={selected}
            aria-label={`Chọn ${video.title}`}
            onCheckedChange={(checked) => onSelect(checked === true)}
          />
        )}
      </div>

      <div className="cv-video-main">
        <a
          href={libraryWatchUrl({ id: video.youtubeId, form: video.form === "SHORT" ? "SHORT" : "VIDEO" })}
          target="_blank"
          rel="noreferrer"
          className="cv-video-title type-body"
          title={video.title}
        >
          {video.title}
        </a>
        <p className="type-meta">
          <MetaFacts
            facts={[
              { key: "channel", icon: <Tv aria-hidden />, value: video.channelTitle },
              {
                key: "at",
                icon: <CalendarDays aria-hidden />,
                value: <LocalTime value={video.publishedAt} format={DAY} />,
              },
              video.viewCount != null && {
                key: "views",
                icon: <Eye aria-hidden />,
                value: `${formatNumber(video.viewCount, { notation: "compact", maximumFractionDigits: 1 })} lượt xem`,
              },
            ]}
          />
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          {!shown && <Badge variant="outline">{STATUS_NAMES[video.status]}</Badge>}
          {video.form === "LIVE" && <Badge variant="outline">{FORM_NAMES.LIVE}</Badge>}
          {video.goneAt && <Badge variant="destructive">Đã gỡ khỏi YouTube</Badge>}
        </div>
      </div>

      <div className="cv-video-controls">
        <NativeSelect
          aria-label="Loại video"
          className="cv-video-category"
          data-by-editor={video.categoryByEditor || undefined}
          value={video.category}
          disabled={!canEdit || busy}
          onChange={(event) => onEdit({ category: event.target.value as LibraryCategory })}
        >
          {LIBRARY_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {libraryCategoryName(category, "vi-VN")}
            </option>
          ))}
        </NativeSelect>

        <ul className="cv-video-heroes" aria-label="Tướng trong video">
          {video.heroIds.map((id) => {
            const hero = heroesById.get(id)
            return (
              <li key={id} className="cv-video-hero">
                <HeroFace hero={hero} />
                <span className="truncate">{hero?.name ?? "…"}</span>
                {canEdit && hero && (
                  <button
                    type="button"
                    className="cv-video-hero-remove"
                    aria-label={`Bỏ ${hero.name}`}
                    disabled={busy}
                    onClick={() => toggleHero(hero)}
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </li>
            )
          })}
          {canEdit && (
            <li>
              <HeroPicker heroes={heroes} selected={video.heroIds} onToggle={toggleHero} disabled={busy}>
                <Button type="button" size="sm" variant="ghost" className="h-7 px-2">
                  <Plus className="size-4" /> {video.heroIds.length ? "Tướng" : "Gắn tướng"}
                </Button>
              </HeroPicker>
            </li>
          )}
        </ul>

        <div className="cv-video-actions">
          {canEdit && byEditor && (
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label="Theo tiêu đề"
              title="Trả loại và tướng về như đọc từ tiêu đề"
              disabled={busy}
              onClick={() => onEdit({ automatic: true })}
            >
              <RotateCcw className="size-4" />
            </Button>
          )}
          {canPublish && (
            <Button
              type="button"
              size="sm"
              variant={shown ? "ghost" : "outline"}
              disabled={busy}
              onClick={() => onEdit({ status: shown ? "HIDDEN" : "PUBLISHED" })}
            >
              {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              {shown ? "Ẩn" : video.form === "LIVE" ? "Hiện như video" : "Hiện"}
            </Button>
          )}
        </div>
      </div>
    </li>
  )
}
