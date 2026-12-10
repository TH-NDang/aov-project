import { useState } from "react"
import { Link } from "react-router"
import { ArrowUpRight, CalendarPlus, Check, Pencil, Undo2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { MediaImage } from "@/components/media-image"
import {
  ReleaseReviewMark,
  ReleaseSourceLinks,
  useReleaseReview,
} from "@/features/publishing/components/skins/hero-release"
import { ReleaseForm } from "@/features/publishing/components/skins/release-form"
import { precisionLabels, releaseText } from "@/features/publishing/model/release-dates"
import { releaseEditorPath, type ReleaseRow } from "./release-dates-model"
import "./release-date-row.css"

/**
 * One hero, form or skin of the review list: its face and names, the date with how much of it is known, the sources to
 * open, and the actions: review, edit in place, or open the hero's page where the same date is shown.
 */
export function ReleaseDateRow({ row, canWrite }: { row: ReleaseRow; canWrite: boolean }) {
  const [editing, setEditing] = useState(false)
  const review = useReleaseReview(row.title)
  const release = row.release

  return (
    <li className="rel-row" data-state={!release ? "missing" : release.reviewedAt ? "reviewed" : "pending"}>
      <MediaImage path={row.face} alt="" className="rel-row-face" />
      <div className="rel-row-main">
        <p className="rel-row-title">
          <span className="rel-row-name">{row.title}</span>
          <span className="type-meta">{row.skinKey ? row.heroName : "Tướng"}</span>
          {row.badge && <span className="rel-row-badge">{row.badge}</span>}
        </p>
        {release ? (
          <>
            <p className="rel-row-date">
              <strong>{releaseText(release)}</strong>
              <span className="type-meta">{precisionLabels[release.datePrecision]}</span>
              {/* The tab and the coloured edge already say a row waits; only a done review shows its day. */}
              {release.reviewedAt && <ReleaseReviewMark value={release} />}
            </p>
            <ReleaseSourceLinks sources={release.sources} />
            {release.note && <p className="type-meta rel-row-note">{release.note}</p>}
          </>
        ) : (
          <p className="type-meta">Chưa có ngày ra mắt ở Việt Nam.</p>
        )}
      </div>
      <div className="rel-row-actions">
        {canWrite && release && (
          <Button
            type="button"
            size="sm"
            variant={release.reviewedAt ? "ghost" : "default"}
            disabled={review.isPending}
            title={release.reviewedAt ? "Đưa về chờ duyệt" : "Đã đối chiếu ngày với nguồn"}
            onClick={() => review.mutate({ value: release, reviewed: !release.reviewedAt })}
          >
            {release.reviewedAt ? <Undo2 className="size-4" /> : <Check className="size-4" />}
            {release.reviewedAt ? "Bỏ duyệt" : "Duyệt"}
          </Button>
        )}
        {canWrite && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-expanded={editing}
            onClick={() => setEditing((open) => !open)}
          >
            {release ? <Pencil className="size-4" /> : <CalendarPlus className="size-4" />}
            {release ? "Sửa" : "Thêm ngày"}
          </Button>
        )}
        <Button asChild size="icon" variant="ghost" className="size-8">
          <Link to={releaseEditorPath(row)} aria-label={`Mở ${row.title} trong trang tướng`} title="Mở trang tướng">
            <ArrowUpRight className="size-4" />
          </Link>
        </Button>
      </div>
      {editing && (
        <ReleaseForm
          className="rel-row-form"
          heroId={row.heroId}
          skinKey={row.skinKey}
          value={release}
          subject={row.title}
          onClose={() => setEditing(false)}
        />
      )}
    </li>
  )
}
