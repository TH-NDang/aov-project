import { ArrowUpRight } from "lucide-react"
import { Link } from "react-router"
import { Button } from "@aov/ui/components/button"
import { changeSetKind } from "@aov/ui/lib/hero-history"
import { cn } from "@aov/ui/lib/utils"
import type { Content } from "@/lib/hero-types"
import { HeroAsset } from "../editing/hero-asset"
import { changeTone, useChangeColors } from "./change-color-preferences"
import { ChangeKindBadge } from "./hero-change-badges"
import { ChangeLines, type RecordedChangeSet } from "./patch-change-lines"

/** One hero of a patch the way the Wiki's patch page shows it: the assessment, the summary, the reason, each change. */
export function HeroNotesCard({
  change,
  name,
  iconAssetId,
  formNote,
  content,
  locale,
  heroPage,
}: {
  change: RecordedChangeSet
  name: string
  iconAssetId?: string | null
  /** Which form the change is of, or that it is the part the forms share. */
  formNote?: string | null
  /** The hero content that names the skills of the changes and draws their icons. */
  content: Content | null
  locale: string
  heroPage: string
}) {
  const kind = changeSetKind(change)
  return (
    <article aria-label={`${name} trên Wiki`} className="min-w-0 rounded-xl border bg-card">
      <header className="flex items-start gap-3 p-4 pb-3">
        <HeroAsset id={iconAssetId} alt="" className="size-11 shrink-0 rounded-lg" frameAspectRatio={1} />
        <div className="grid min-w-0 flex-1 gap-1">
          <h3 className="text-base leading-6 font-semibold break-words">{name}</h3>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {change.introducesHero && kind !== "RELEASE" && <ChangeKindBadge kind="RELEASE" />}
            {kind && <ChangeKindBadge kind={kind} />}
            {formNote && <span className="type-meta rounded-md bg-muted px-1.5">{formNote}</span>}
          </p>
        </div>
        <Button asChild variant="ghost" size="icon-sm">
          <Link to={heroPage} aria-label={`Trang tướng ${name}`} title="Trang tướng">
            <ArrowUpRight aria-hidden />
          </Link>
        </Button>
      </header>
      <div className="grid min-w-0 gap-3 px-4 pb-4">
        {change.summary && (
          <p className="type-body" lang={change.actualLocale}>
            {change.summary}
          </p>
        )}
        <ReasonQuote reason={change.reason} kind={kind ?? ""} />
        {change.changes.length > 0 && (
          <ChangeLines changes={change.changes} content={content} heroId={change.heroId} locale={locale} brief />
        )}
      </div>
    </article>
  )
}

/** Why the developer changed the hero, quoted from the official notes and tinted like its assessment. */
function ReasonQuote({ reason, kind }: { reason: RecordedChangeSet["reason"]; kind: string }) {
  const { colors } = useChangeColors()
  if (!reason?.text) return null
  return (
    <figure className={cn("grid gap-1 rounded-lg border px-3 py-2.5", changeTone(kind, colors))}>
      <figcaption className="type-meta text-current">Lý do chỉnh sửa</figcaption>
      <blockquote lang={reason.locale} className="type-body whitespace-pre-line text-foreground">
        {reason.text}
      </blockquote>
    </figure>
  )
}
