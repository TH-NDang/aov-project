import { useState } from "react"
import { CalendarDays, Clock3, ExternalLink, Tv } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { videoProviderName, videoWatchUrl } from "@aov/ui/lib/video-playback"
import { usePatchCodes, useVideoSubjects } from "@/features/videos/use-video-actions"
import { VideoFormDialog } from "@/features/videos/video-form-dialog"
import { PURPOSE_LABELS, subjectLabel, type AdminVideo } from "@/features/videos/video-model"
import { formatClock } from "@/lib/clock"
import { QueueFoot } from "./queue-foot"
import { VideoStill } from "./video-still"

const ICON = "size-3.5"

/** The open video: watched in place, with what it will be filed under when it goes up. */
export function VideoDetail({
  video,
  canPublish,
  canWrite,
  onPublish,
  onHide,
}: {
  video: AdminVideo
  canPublish: boolean
  canWrite: boolean
  onPublish: () => void
  onHide: () => void
}) {
  const subjects = useVideoSubjects().data ?? []
  const patch = usePatchCodes().get(video.patchVariantId ?? "")
  const [editing, setEditing] = useState(false)
  return (
    <>
      <div className="tdy-detail-body">
        <VideoStill video={video} title={video.title} />
        <h2 className="type-section-title text-pretty">{video.title}</h2>
        <MetaFacts
          className="type-body"
          facts={[
            video.channelName && { label: "Kênh", value: video.channelName, icon: <Tv className={ICON} /> },
            video.publishedOn && {
              label: "Ngày đăng",
              value: formatCalendarDate(video.publishedOn),
              icon: <CalendarDays className={ICON} />,
            },
            video.durationSeconds && {
              label: "Dài",
              value: formatClock(video.durationSeconds),
              icon: <Clock3 className={ICON} />,
            },
          ]}
        />
        <dl className="tdy-facts">
          <dt>Gắn vào</dt>
          <dd>{subjectLabel(subjects, video)}</dd>
          <dt>Loại</dt>
          <dd>{PURPOSE_LABELS[video.purpose]}</dd>
          {patch && (
            <>
              <dt>Patch</dt>
              <dd>{patch}</dd>
            </>
          )}
          {video.note && (
            <>
              <dt>Ghi chú</dt>
              <dd>{video.note}</dd>
            </>
          )}
        </dl>
      </div>
      <QueueFoot
        main={{ label: "Đăng", disabled: !canPublish, onClick: onPublish }}
        skip={{ label: "Bỏ", disabled: !canWrite, onClick: onHide }}
      >
        <Button asChild variant="ghost" size="icon">
          <a
            href={videoWatchUrl(video)}
            target="_blank"
            rel="noreferrer"
            aria-label={`Mở trên ${videoProviderName(video) || "trang gốc"}`}
            title={`Mở trên ${videoProviderName(video) || "trang gốc"}`}
          >
            <ExternalLink aria-hidden />
          </a>
        </Button>
        <Button type="button" variant="ghost" disabled={!canWrite || !subjects.length} onClick={() => setEditing(true)}>
          Sửa
        </Button>
      </QueueFoot>
      <VideoFormDialog
        open={editing}
        video={video}
        subjects={subjects}
        initialSubject={null}
        onClose={() => setEditing(false)}
      />
    </>
  )
}
