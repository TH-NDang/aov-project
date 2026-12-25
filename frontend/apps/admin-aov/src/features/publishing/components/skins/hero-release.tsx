import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { CalendarDays, Check, ExternalLink, Pencil, Undo2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { LocalTime } from "@aov/ui/components/local-time"
import { cn } from "@aov/ui/lib/utils"
import { backendRequest } from "@/app/auth/session"
import { createPublishingApi, publishingKeys, type ReleaseDate, type ReleaseSource } from "@/lib/api/publishing-api"
import { RELEASE_REGION, releaseText, sourceKindLabels, sourceSite } from "../../model/release-dates"
import { ReleaseForm } from "./release-form"
import "./hero-release.css"

const api = createPublishingApi(backendRequest)

const DAY: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" }

/** The hero's release dates and its skins', read once for the hero. */
export function useHeroReleases(heroId?: string) {
  return useQuery({
    queryKey: publishingKeys.releases(heroId ?? "", RELEASE_REGION),
    queryFn: () => api.releases(heroId!, RELEASE_REGION),
    enabled: !!heroId,
    staleTime: 60000,
    retry: false,
  })
}

/** Marks a release checked against its sources, or sends it back to wait, and refreshes every release read. */
function useReleaseReview(subject: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ value, reviewed }: { value: ReleaseDate; reviewed: boolean }) =>
      api.reviewRelease(value.heroId, value.skinKey ?? null, RELEASE_REGION, reviewed, value.version),
    meta: { successMessage: `Đã cập nhật trạng thái duyệt của ${subject}.` },
    onSuccess: () => client.invalidateQueries({ queryKey: publishingKeys.allReleases }),
  })
}

/** Whether an editor has checked the date against its sources, with who-knows-when on hover. */
function ReleaseReviewMark({ value }: { value: ReleaseDate }) {
  if (!value.reviewedAt) return <span className="rel-mark rel-mark-pending">Chờ duyệt</span>
  return (
    <span className="rel-mark rel-mark-reviewed">
      <Check className="size-3" aria-hidden="true" />
      Đã duyệt <LocalTime value={value.reviewedAt} format={DAY} />
    </span>
  )
}

/** The sources of a release as links named by their kind and site; the note says what each one shows. */
export function ReleaseSourceLinks({ sources, className }: { sources: readonly ReleaseSource[]; className?: string }) {
  if (!sources.length) return <span className={cn("type-meta", className)}>Chưa ghi nguồn</span>
  return (
    <ul className={cn("rel-sources-list", className)} aria-label="Nguồn">
      {sources.map((source) => (
        <li key={source.url}>
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className={cn("rel-source", source.kind === "CROSS_CHECK" && "rel-source-cross")}
            title={source.note ? `${source.note}\n${source.url}` : source.url}
          >
            <span className="rel-source-kind">{sourceKindLabels[source.kind]}</span>
            <span className="rel-source-site">{source.note || sourceSite(source.url)}</span>
            <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
          </a>
        </li>
      ))}
    </ul>
  )
}

/**
 * When the hero, or one of its skins, came out in Vietnam: one line with the date, whether it was checked and its
 * sources, or the form. It follows the game rather than a patch, so saving needs no draft and the Wiki shows it at once.
 */
export function ReleaseDateEditor({
  heroId,
  skinKey = null,
  canWrite,
  className,
}: {
  heroId: string
  /** The skin whose date this is; none for the hero itself. */
  skinKey?: string | null
  canWrite: boolean
  className?: string
}) {
  const releases = useHeroReleases(heroId)
  const value = skinKey
    ? releases.data?.skins.find((row) => row.skinKey === skinKey)
    : (releases.data?.hero ?? undefined)
  const subject = skinKey ? "trang phục" : "tướng"
  const [editing, setEditing] = useState(false)
  const review = useReleaseReview(subject)

  if (editing)
    return (
      <ReleaseForm
        className={className}
        heroId={heroId}
        skinKey={skinKey}
        value={value}
        subject={subject}
        onClose={() => setEditing(false)}
      />
    )

  return (
    <div className={cn("rel-line", className)}>
      <div className="rel-line-head">
        <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />
        {value ? (
          <>
            <span className="type-meta">
              Ra mắt ở Việt Nam <strong className="font-semibold text-foreground">{releaseText(value)}</strong>
            </span>
            <ReleaseReviewMark value={value} />
          </>
        ) : (
          <span className="type-meta">
            {releases.isError ? "Chưa tải được ngày ra mắt." : "Chưa có ngày ra mắt ở Việt Nam."}
          </span>
        )}
        <span className="rel-line-actions">
          {canWrite && value && (
            <Button
              type="button"
              variant={value.reviewedAt ? "ghost" : "outline"}
              size="sm"
              className="h-7 px-2"
              disabled={review.isPending}
              title={value.reviewedAt ? "Đưa về chờ duyệt" : "Đã đối chiếu ngày với nguồn"}
              onClick={() => review.mutate({ value, reviewed: !value.reviewedAt })}
            >
              {value.reviewedAt ? <Undo2 className="size-3.5" /> : <Check className="size-3.5" />}
              {value.reviewedAt ? "Bỏ duyệt" : "Duyệt"}
            </Button>
          )}
          {canWrite && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7 shrink-0"
              aria-label={`Chỉnh sửa ngày ra mắt của ${subject}`}
              title={`Chỉnh sửa ngày ra mắt của ${subject}`}
              data-direct-edit
              disabled={releases.isPending}
              onClick={() => setEditing(true)}
            >
              <Pencil className="size-3.5" />
            </Button>
          )}
        </span>
      </div>
      {value && <ReleaseSourceLinks sources={value.sources} />}
      {value?.note && <p className="type-meta rel-note">{value.note}</p>}
    </div>
  )
}
