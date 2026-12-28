import { useState } from "react"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { PictureViewer } from "../../../components/picture-viewer"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import type { Roadmap } from "../../../lib/roadmaps"
import "./roadmap-source.css"

/**
 * What the months of the events are based on: the picture of the organizer's roadmap, which opens large, and the way to
 * the article it is in. `circuit` is given on the page of one event, which is told only of what differs about itself.
 */
export function RoadmapSource({ roadmap, circuit }: { roadmap: Roadmap; circuit?: string | null }) {
  const { text, languageTag } = useStreamLocale()
  const [open, setOpen] = useState(false)
  const { year, publisher, day, differs } = roadmap
  const name = text(`Lộ trình thể thao điện tử ${year} của ${publisher}`, `${publisher}'s ${year} esports roadmap`)
  return (
    <div className="tn-roadmap">
      <button
        type="button"
        className="tn-roadmap-picture"
        aria-label={text(`Xem ảnh lớn: ${name}`, `Enlarge: ${name}`)}
        onClick={() => setOpen(true)}
      >
        <img src={roadmap.small} alt="" width={720} height={405} loading="lazy" />
        <span aria-hidden="true">
          <StreamIcon name="expand" size={16} />
        </span>
      </button>
      <div className="tn-roadmap-words">
        <small>
          {text("Nguồn, đăng ngày ", "Source, published ")}
          <time dateTime={day}>
            {formatCalendarDate(day, { day: "numeric", month: "numeric", year: "numeric" }, languageTag)}
          </time>
        </small>
        <strong>{name}</strong>
        {differs && (circuit === undefined || circuit === differs.circuit) && <p>{text(...differs.words)}</p>}
        <a href={roadmap.url} target="_blank" rel="noreferrer noopener">
          {text("Đọc bài viết gốc", "Read the article")}
          <StreamIcon name="external" size={14} />
        </a>
      </div>
      {open && <PictureViewer urls={[roadmap.picture]} alt={name} at={0} onClose={() => setOpen(false)} />}
    </div>
  )
}
