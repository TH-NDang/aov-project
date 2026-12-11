import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Link } from "react-router"
import { ChangeDisclosure, ChangeKind, ChangeList } from "../../components/change-list"
import { ChangeReason } from "../../components/change-reason"
import { ChangeTag } from "../../components/change-tag"
import { FormTags } from "../../components/form-tags"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import type { HeroDetail } from "../../lib/hero-api"
import type { FormLabel } from "../../lib/hero-form-labels"
import type { PatchChangeRow } from "../../lib/updates-api"
import { HeroPatchVideoButton } from "./patch-videos"

/**
 * One change set inside a hero's card: the hero's own, or for a hero with forms (ADR-024) one form's or the shared
 * part's. Its page is where its abilities live: a form's place on its hero's page.
 */
export interface HeroPart {
  key: string
  row: PatchChangeRow
  /** The hero or form as of this update, which names the abilities its changes touch. */
  hero?: HeroDetail
  /** What the change set did, as lists read it: a form that came out later reads as a new form. */
  kind: string
  summary: string
  /** The form the part is about. */
  form?: FormLabel
  /** The part shared by every form of the hero. */
  shared?: boolean
  page: string | null
}

/** The line that names a part inside a card of several: its form (or the shared part), its kind and its count. */
export function HeroPartHead({ part, variantId }: { part: HeroPart; variantId: string }) {
  const text = useWikiText()
  const count = part.row.changes?.length ?? 0
  return (
    <header className="wiki-patch-hero-part-head">
      {part.form ? (
        <FormTags forms={[part.form]} className="wiki-patch-hero-part-form" />
      ) : (
        part.shared && <span className="wiki-patch-hero-part-shared">{text("Phần chung", "Shared")}</span>
      )}
      <ChangeKind kind={part.kind} />
      {count > 0 && <span>{text(`${count} thay đổi`, count === 1 ? "1 change" : `${count} changes`)}</span>}
      <HeroPatchVideoButton variantId={variantId} heroId={part.row.heroId ?? part.hero?.id} />
    </header>
  )
}

/** What a part says: its summary unless the whole update says it once, the developer's reason, then its changes. */
export function HeroPartBody({
  part,
  variantId,
  showSummary,
  open,
  onToggle,
  onLongChange,
}: {
  part: HeroPart
  variantId: string
  showSummary: boolean
  open: boolean
  onToggle: () => void
  onLongChange: (long: boolean) => void
}) {
  const scope = useWikiContext()
  const layout = usePageLayout()
  const text = useWikiText()
  const { row, hero, kind } = part
  const variant = scope.options?.patches.find((patch) => patch.id === variantId)
  const count = row.changes?.length ?? 0
  const page = part.page
  return (
    <>
      {showSummary && part.summary && <p lang={row.actualLocale ?? undefined}>{part.summary}</p>}
      <ChangeReason reason={row.reason} />
      {count > 0 && (
        <ChangeDisclosure count={count} open={open} onToggle={onToggle} onLongChange={onLongChange}>
          <ChangeList
            changes={row.changes ?? []}
            hero={hero}
            overallKind={kind}
            kindMark={(change) => <ChangeTag kind={change} />}
            skillAction={
              hero && page
                ? (key) => (
                    <Link
                      className="wiki-change-skill-link"
                      to={`${page}?${variant && !variant.isCurrent ? `season=${variant.seasonId}&patch=${variantId}&` : ""}skill=${encodeURIComponent(key)}#wiki-kit-title`}
                    >
                      {layout === "compact"
                        ? text("Xem kỹ năng", "See ability")
                        : text("Xem kỹ năng đầy đủ", "See full ability")}
                      <WikiIcon name="arrow" size={14} />
                    </Link>
                  )
                : undefined
            }
          />
        </ChangeDisclosure>
      )}
    </>
  )
}
