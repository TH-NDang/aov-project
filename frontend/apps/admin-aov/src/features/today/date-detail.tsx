import { useState } from "react"
import { Link } from "react-router"
import { ArrowUpRight } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { readVideoLink } from "@aov/ui/lib/video-playback"
import { MediaImage } from "@/components/media-image"
import { ReleaseSourceLinks } from "@/features/publishing/components/skins/hero-release"
import { ReleaseForm } from "@/features/publishing/components/skins/release-form"
import { precisionLabels, releaseText } from "@/features/publishing/model/release-dates"
import { editorPath, type SheetRow } from "@/features/skins/skins-model"
import { QueueFoot } from "@/components/work-queue/queue-foot"
import { VideoStill } from "@/features/videos/video-still"
import "./date-detail.css"

/** The date beside what it was read from; an official video plays here, so most dates need no other tab. */
export function DateDetail({
  row,
  canWrite,
  onApprove,
  onLater,
}: {
  row: SheetRow
  canWrite: boolean
  onApprove: () => void
  /** Leaves the date waiting and opens the next one; none at the end of the list. */
  onLater?: () => void
}) {
  const [editing, setEditing] = useState(false)
  const release = row.release!
  const videos = release.sources.flatMap((source) => {
    const video = source.kind === "OFFICIAL_VIDEO" ? readVideoLink(source.url) : null
    return video ? [{ url: source.url, video }] : []
  })
  return (
    <>
      <div className="que-detail-body">
        <div className="tdy-date-head">
          <MediaImage path={row.face} className="size-16 shrink-0 rounded-lg object-cover" />
          <div className="min-w-0">
            <h2 className="type-section-title">{row.title}</h2>
            <p className="type-meta">
              {[row.skinKey ? row.heroName : "Tướng", row.badge?.name].filter(Boolean).join(", ")}
            </p>
          </div>
        </div>
        {editing ? (
          <ReleaseForm
            heroId={row.heroId}
            skinKey={row.skinKey}
            value={release}
            subject={row.title}
            onClose={() => setEditing(false)}
          />
        ) : (
          <>
            <p>
              <strong className="type-page-title block first-letter:uppercase">{releaseText(release)}</strong>
              {release.datePrecision !== "DAY" && (
                <span className="type-meta block">{precisionLabels[release.datePrecision]}</span>
              )}
            </p>
            {videos[0] && <VideoStill key={videos[0].url} video={videos[0].video} title={row.title} />}
            <ReleaseSourceLinks sources={release.sources} />
            {release.note && <p className="type-meta">{release.note}</p>}
          </>
        )}
      </div>
      {!editing && (
        <QueueFoot
          main={{ label: "Duyệt", disabled: !canWrite, onClick: onApprove }}
          skip={{ label: "Để sau", disabled: !onLater, onClick: () => onLater?.() }}
        >
          <Button asChild variant="ghost" size="icon">
            <Link to={editorPath(row)} aria-label="Mở trang tướng" title="Mở trang tướng">
              <ArrowUpRight aria-hidden />
            </Link>
          </Button>
          {canWrite && (
            <Button type="button" variant="ghost" onClick={() => setEditing(true)}>
              Sửa ngày
            </Button>
          )}
        </QueueFoot>
      )}
    </>
  )
}
