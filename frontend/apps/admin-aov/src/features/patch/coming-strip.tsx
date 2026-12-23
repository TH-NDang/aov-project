import type { ReactNode } from "react"
import { Segmented } from "@/components/segmented"
import type { ComingPatch } from "./coming-patch"
import "./coming-strip.css"

/**
 * What a patch still to come does to the thing on screen, under its head. Where both versions can be opened the strip
 * switches between them; elsewhere `title` says what there is to know.
 */
export function ComingStrip({
  patch,
  title,
  ahead = false,
  onAhead,
  badges,
  summary,
  locale,
  note,
  children,
}: {
  patch: ComingPatch
  title?: string
  /** The version on screen is the one of that patch. */
  ahead?: boolean
  /** Opens the other version; left out where there is only one. */
  onAhead?: (ahead: boolean) => void
  /** What kind of change it is. */
  badges?: ReactNode
  summary?: string | null
  locale?: string | null
  /** Why the version on screen cannot be edited. */
  note?: ReactNode
  /** Where to read more. */
  children?: ReactNode
}) {
  return (
    <section className="cms-strip" aria-label={`Thay đổi ở ${patch.noun}`}>
      <div className="cms-parts">
        <div className="cms-lead">
          {onAhead ? (
            <Segmented
              label="Bản đang xem"
              value={ahead ? "coming" : "live"}
              options={[
                ["live", "Đang chơi"],
                ["coming", patch.tab],
              ]}
              onChange={(next) => onAhead(next === "coming")}
            />
          ) : (
            <span className="type-label">{title}</span>
          )}
          {badges}
        </div>
        {children && (
          <div className="cms-more" data-beside={!!summary || undefined}>
            {children}
          </div>
        )}
        {summary && (
          <p className="cms-summary type-body" lang={locale ?? undefined}>
            {summary}
          </p>
        )}
        {note && <p className="cms-note type-meta">{note}</p>}
      </div>
    </section>
  )
}
