import { useDeferredValue, useMemo, useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ChevronLeft } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { useContentTop } from "@aov/ui/hooks/use-content-top"
import { useSession } from "@/app/auth/auth-gate"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import type { PublicationOverview, Variant } from "@/features/publishing/api/publication-overview"
import { heroChangesOptions } from "@/features/publishing/api/hero-changes-api"
import { HeroNotesCard } from "@/features/publishing/components/patch-changes/hero-notes-card"
import type { RecordedChangeSet } from "@/features/publishing/components/patch-changes/patch-change-lines"
import { useHeroAtPatch } from "@/features/publishing/components/patch-changes/use-hero-at-patch"
import { useHeroEntries } from "@/features/publishing/components/patch-changes/use-hero-entries"
import { changeFormNote } from "@/features/publishing/model/hero-forms-model"
import { draftPreview, recordedDraft, type HeroDraft } from "@/features/publishing/model/patch-changes/hero-draft"
import type { PatchEntry } from "./entry-picker"
import { HeroEditor } from "./hero-editor"
import { HeroAdd, HeroList, HeroOrder } from "./hero-list"
import { ToolSheet } from "@/components/tool-sheet"
import type { HeroDrafts } from "./use-hero-drafts"
import { usePatchHeroes } from "./use-patch-heroes"
import { useFormKeys } from "@/hooks/use-form-keys"
import "./hero-changes.css"

interface HeroChangesProps {
  variant: Variant
  data: PublicationOverview
  locale: string
  drafts: HeroDrafts
}

/** What the patch did to each hero, written hero after hero beside their list. */
export function HeroChanges(props: HeroChangesProps) {
  const changes = useQuery(heroChangesOptions(props.variant.id, props.locale))
  if (changes.isPending) return <LoadingState className="phc-state" />
  if (changes.isLoadingError)
    return <ErrorState className="phc-state" error={changes.error} onRetry={() => void changes.refetch()} />
  return <HeroPanes {...props} changes={changes.data ?? []} />
}

function HeroPanes({
  variant,
  data,
  locale,
  drafts,
  changes,
}: HeroChangesProps & { changes: readonly RecordedChangeSet[] }) {
  const canWrite = !!useSession().actor?.capabilities.includes("patch:write")
  const heroes = useHeroEntries(locale)
  const byId = useMemo(() => new Map(heroes.map((hero) => [hero.id, hero])), [heroes])
  const { groups, listed, recorded, unsaved, at, selected, view, open, leave } = usePatchHeroes(
    changes,
    drafts.drafts,
    (heroId) => canWrite && byId.has(heroId),
  )
  const [adding, setAdding] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const pane = useRef<HTMLDivElement>(null)
  useContentTop(pane, selected)

  const entryOf = (heroId: string): PatchEntry =>
    byId.get(heroId) ?? { id: heroId, name: recorded.get(heroId)?.heroCode ?? heroId }
  const noteOf = (change: RecordedChangeSet) => changeFormNote(change, changes, (id) => byId.get(id)?.name)

  const change = selected ? recorded.get(selected) : undefined
  // A new hero is followed by the others still being written, a recorded one by the next of the list.
  const waiting = unsaved.filter((heroId) => heroId !== selected)
  const nextId = selected && !change ? waiting[0] : listed[at + 1]
  const reference = useHeroAtPatch(selected ?? "", change, data, variant.id)
  // The hero after this one is read ahead, so it opens at once.
  useHeroAtPatch(nextId ?? "", nextId ? recorded.get(nextId) : undefined, data, variant.id)

  const recordedAs = useMemo(() => recordedDraft(change, locale), [change, locale])
  const entry = selected ? drafts.drafts.get(selected) : undefined
  const draft = entry?.draft ?? recordedAs

  const goTo = (heroId: string) => {
    open(heroId)
    const rows = list.current?.querySelectorAll<HTMLElement>("[data-hero]") ?? []
    const row = [...rows].find((entry) => entry.dataset.hero === heroId)
    row?.focus({ preventScroll: true })
    row?.scrollIntoView({ block: "nearest" })
  }
  const goNext = () => (nextId ? goTo(nextId) : setAdding(true))
  const move = (by: number) => {
    const heroId = listed[at + by]
    if (heroId) goTo(heroId)
  }

  const add = canWrite && (
    <HeroAdd heroes={heroes} recorded={new Set(recorded.keys())} open={adding} onOpenChange={setAdding} onPick={open} />
  )
  const card = selected && (
    <HeroPreview
      hero={entryOf(selected)}
      change={change}
      formNote={change && noteOf(change)}
      draft={canWrite ? draft : undefined}
      reference={reference}
      variantId={variant.id}
      locale={locale}
    />
  )
  const opened = view.opened && !!selected
  return (
    <div className="phc-panes" data-open={opened || undefined}>
      <section className="phc-pane phc-list" aria-label="Tướng trong patch">
        <HeroList
          listRef={list}
          groups={groups}
          selected={view.compact ? undefined : selected}
          drafts={drafts.drafts}
          entryOf={entryOf}
          noteOf={noteOf}
          onOpen={open}
          lead={
            canWrite && (
              <>
                {add}
                {changes.length > 1 && <HeroOrder variantId={variant.id} changes={changes} entryOf={entryOf} />}
              </>
            )
          }
        />
        {!listed.length && <EmptyState className="phc-state">Patch chưa có tướng nào.</EmptyState>}
      </section>
      <div className="phc-main" data-editing={canWrite || undefined}>
        {selected && (!view.compact || opened) && (
          <>
            <section ref={pane} className="phc-pane phc-hero" aria-label="Tướng đang mở">
              <div className="phc-back">
                <Button type="button" variant="ghost" size="sm" onClick={view.close}>
                  <ChevronLeft aria-hidden /> Các tướng
                </Button>
                <span className="type-meta tabular-nums">
                  {at + 1}/{listed.length}
                </span>
              </div>
              {canWrite ? (
                <HeroEditor
                  key={selected}
                  hero={entryOf(selected)}
                  change={change}
                  variantId={variant.id}
                  locale={locale}
                  reference={reference}
                  draft={draft}
                  entry={entry}
                  onEdit={(edited) => drafts.edit(selected, change, edited)}
                  onSave={() => {
                    drafts.save(selected, entryOf(selected).name, draft)
                    if (nextId || !change) goNext()
                  }}
                  onDrop={() => {
                    drafts.drop(selected)
                    if (!change) leave()
                  }}
                  next={nextId ? entryOf(nextId) : undefined}
                  onNext={goNext}
                  onMove={move}
                  onPreview={() => setPreviewing(true)}
                />
              ) : (
                <ReadOnlyHero onMove={move}>{card}</ReadOnlyHero>
              )}
            </section>
            {canWrite && (
              <aside className="phc-pane phc-preview" aria-label="Trên Wiki">
                <h2 className="type-label text-muted-foreground">Trên Wiki</h2>
                {card}
              </aside>
            )}
          </>
        )}
      </div>
      <ToolSheet title="Trên Wiki" open={previewing} onClose={() => setPreviewing(false)}>
        <div className="pt-4">{card}</div>
      </ToolSheet>
    </div>
  )
}

function ReadOnlyHero({ onMove, children }: { onMove: (by: number) => void; children: React.ReactNode }) {
  useFormKeys({ move: onMove })
  return <div className="phc-card">{children}</div>
}

/** The hero the way the Wiki's patch page will show it, following the form without slowing down the typing. */
function HeroPreview({
  hero,
  change,
  formNote,
  draft,
  reference,
  variantId,
  locale,
}: {
  hero: PatchEntry
  change?: RecordedChangeSet
  formNote?: string | null
  /** What is being written; readers see what is recorded. */
  draft?: HeroDraft
  reference: ReturnType<typeof useHeroAtPatch>
  variantId: string
  locale: string
}) {
  const written = useDeferredValue(draft)
  const shown = written ? draftPreview(change, { id: hero.id, code: change?.heroCode ?? "" }, written, locale) : change
  if (!shown) return null
  return (
    <HeroNotesCard
      change={shown}
      name={hero.name}
      iconAssetId={hero.iconAssetId}
      formNote={formNote}
      content={reference.content}
      locale={locale}
      heroPage={
        change?.toHeroRevisionId
          ? `/hero/${hero.id}?revision=${change.toHeroRevisionId}`
          : `/hero/${hero.id}?view=patch&atPatch=${variantId}`
      }
    />
  )
}
