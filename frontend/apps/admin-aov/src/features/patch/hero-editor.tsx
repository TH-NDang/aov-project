import { useEffect, useRef, useState } from "react"
import { Button } from "@aov/ui/components/button"
import { Kbd } from "@aov/ui/components/kbd"
import { ErrorState, LoadingState } from "@/components/query-state"
import { HeroAsset } from "@/features/publishing/components/editing/hero-asset"
import { useHeroForms } from "@/features/publishing/components/editing/hero-forms"
import { HeroChangeFields } from "@/features/publishing/components/patch-changes/hero-change-fields"
import type { RecordedChangeSet } from "@/features/publishing/components/patch-changes/patch-change-lines"
import { PatchSourcesButton, usePatchSources } from "@/features/publishing/components/patch-changes/patch-sources"
import {
  changedParts,
  draftKind,
  draftProblems,
  type HeroDraft,
} from "@/features/publishing/model/patch-changes/hero-draft"
import type { Content } from "@/lib/hero-types"
import type { PatchEntry } from "./entry-picker"
import type { HeroDraftEntry } from "./use-hero-drafts"
import { useFormKeys } from "@/hooks/use-form-keys"
import "./hero-editor.css"

const KINDS = ["BUFF", "NERF", "ADJUSTMENT", "REWORK", "FIX"]

/** The assessments a hero can take. A release is said once, when the hero is added (ADR-016), and never of the part a
 * hero's forms share (ADR-024). */
function useHeroKinds(heroId: string, change: RecordedChangeSet | undefined, chosen: string) {
  const forms = useHeroForms(change ? undefined : heroId).data
  const sharedPart = forms?.holder?.id === heroId && forms.forms.length > 0
  const release = change ? change.introducesHero : !!forms && !sharedPart
  return [...KINDS, ...(release ? ["RELEASE"] : []), ...(chosen === "OTHER" ? ["OTHER"] : [])]
}

export interface HeroEditorProps {
  hero: PatchEntry
  change?: RecordedChangeSet
  variantId: string
  locale: string
  /** What the hero's skills and stats are, once read. */
  reference: { content: Content | null; isPending: boolean; error: unknown }
  draft: HeroDraft
  entry?: HeroDraftEntry
  onEdit: (draft: HeroDraft) => void
  onSave: () => void
  onDrop: () => void
  /** The hero after this one; none at the end of the list. */
  next?: PatchEntry
  onNext: () => void
  onMove: (by: number) => void
  onPreview: () => void
}

/** Everything written about one hero, saved by one button that then opens the next hero. */
export function HeroEditor({
  hero,
  change,
  variantId,
  locale,
  reference,
  draft,
  entry,
  onEdit,
  onSave,
  onDrop,
  next,
  onNext,
  onMove,
  onPreview,
}: HeroEditorProps) {
  const root = useRef<HTMLFormElement>(null)
  const [tries, setTries] = useState(0)
  const kinds = useHeroKinds(hero.id, change, draftKind(draft))
  const source = change?.sourceKind ?? "PATCH_NOTES"
  const sources = usePatchSources(variantId)
  const unsourced = source === "PATCH_NOTES" && sources.isSuccess && !sources.data.length
  const dirty = !change || !!entry?.dirty
  const problems = dirty ? draftProblems(draft, changedParts(change, draft, locale), source) : null

  // A hero just added is there to be written about.
  const ready = !reference.isPending
  useEffect(() => {
    if (!change && ready) root.current?.querySelector<HTMLElement>("[type=radio]")?.focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only as the form opens
  }, [ready])

  // A save that cannot go through leads to the first field that holds it back.
  useEffect(() => {
    if (tries)
      root.current
        ?.querySelector<HTMLElement>("[aria-invalid=true], [data-invalid] :is(input, select, textarea, button)")
        ?.focus()
  }, [tries])

  const submit = () => {
    if (!dirty) return onNext()
    if (problems || unsourced) return setTries((count) => count + 1)
    onSave()
  }
  useFormKeys({ submit, move: onMove })

  const nextStep = next ? `sang ${next.name}` : change ? null : "thêm tướng"
  const main = dirty ? ["Lưu", nextStep].filter(Boolean).join(", ") : next ? `Sang ${next.name}` : "Thêm tướng"
  return (
    <form
      ref={root}
      className="phe-editor"
      aria-label={`Thay đổi của ${hero.name}`}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <div className="phe-body">
        <header className="phe-head">
          <HeroAsset id={hero.iconAssetId} alt="" className="size-12 shrink-0 rounded-lg" frameAspectRatio={1} />
          <h2 className="type-page-title min-w-0 break-words">{hero.name}</h2>
        </header>
        {unsourced && (
          <div className="phe-notice" role={tries ? "alert" : undefined}>
            <p className="type-body">Patch chưa có link nguồn.</p>
            <PatchSourcesButton variantId={variantId} canEdit />
          </div>
        )}
        {entry?.error && (
          <p role="alert" className="type-body text-destructive">
            {entry.error}
          </p>
        )}
        {!!reference.error && <ErrorState error={reference.error} />}
        {reference.isPending ? (
          <LoadingState />
        ) : (
          <HeroChangeFields
            draft={draft}
            onChange={onEdit}
            change={change}
            kinds={kinds}
            source={source}
            heroId={hero.id}
            locale={locale}
            reference={reference.content}
            problems={tries ? problems : null}
          />
        )}
      </div>
      <div className="phe-foot">
        <Button type="submit" disabled={reference.isPending || (entry?.saving && dirty)}>
          {main} <Kbd className="phe-key">Ctrl Enter</Kbd>
        </Button>
        {(entry?.dirty || !change) && (
          <Button type="button" variant="ghost" onClick={onDrop}>
            {change ? "Bỏ thay đổi" : "Bỏ tướng này"}
          </Button>
        )}
        <Button type="button" variant="ghost" className="phe-more" onClick={onPreview}>
          Xem
        </Button>
      </div>
    </form>
  )
}
