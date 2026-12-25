import { useState } from "react"
import { CalendarDays, Clock3, ExternalLink, Trash2, Tv } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { videoProviderName, videoWatchUrl } from "@aov/ui/lib/video-playback"
import { NativeSelect } from "@/components/native-select"
import { QueueFoot } from "@/components/work-queue/queue-foot"
import { formatClock } from "@/lib/clock"
import { usePatchCodes, useVideoSubjects } from "./use-video-actions"
import { VideoFormDialog } from "./video-form-dialog"
import { PURPOSE_LABELS, purposesFor, subjectLabel, type AdminVideo, type VideoPurpose } from "./video-model"
import { VideoStill } from "./video-still"

const ICON = "size-3.5"

interface DetailStep {
  label: string
  disabled: boolean
  onClick: () => void
}

/** The open video: watched in place, with what it is filed under. */
export function VideoDetail({
  video,
  canChange,
  main,
  skip,
  onPurpose,
  onRemove,
}: {
  video: AdminVideo
  canChange: boolean
  main?: DetailStep
  skip?: DetailStep
  onPurpose: (purpose: VideoPurpose) => void
  onRemove: () => void
}) {
  const subjects = useVideoSubjects().data ?? []
  const patch = usePatchCodes().get(video.patchVariantId ?? "")
  const [editing, setEditing] = useState(false)
  const source = `Mở trên ${videoProviderName(video) || "trang gốc"}`
  return (
    <>
      <div className="que-detail-body">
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
        <dl className="que-facts" data-fields>
          <dt>Gắn vào</dt>
          <dd>{subjectLabel(subjects, video)}</dd>
          <dt>Loại</dt>
          <dd>
            <NativeSelect
              aria-label="Loại video"
              value={video.purpose}
              disabled={!canChange}
              onChange={(event) => onPurpose(event.target.value as VideoPurpose)}
            >
              {purposesFor(video.subjectKind, video.purpose).map((purpose) => (
                <option key={purpose} value={purpose}>
                  {PURPOSE_LABELS[purpose]}
                </option>
              ))}
            </NativeSelect>
          </dd>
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
      <QueueFoot main={main} skip={skip}>
        <Button asChild variant="ghost" size="icon">
          <a href={videoWatchUrl(video)} target="_blank" rel="noreferrer" aria-label={source} title={source}>
            <ExternalLink aria-hidden />
          </a>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Xóa video"
          title="Xóa video"
          disabled={!canChange}
          onClick={onRemove}
        >
          <Trash2 aria-hidden />
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={!canChange || !subjects.length}
          onClick={() => setEditing(true)}
        >
          Sửa
        </Button>
      </QueueFoot>
      <VideoFormDialog
        open={editing}
        video={video}
        subjects={subjects}
        initialSubject={null}
        onClose={() => setEditing(false)}
        showHero
      />
    </>
  )
}
