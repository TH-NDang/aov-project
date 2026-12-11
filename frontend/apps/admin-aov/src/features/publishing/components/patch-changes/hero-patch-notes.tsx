import { useEffect, useId, useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowUpRight, Pencil } from "lucide-react"
import { Link } from "react-router"
import { Button } from "@aov/ui/components/button"
import { changeKindIcon } from "@aov/ui/components/change-kind-icons"
import { changeKindLabel, countChangeKinds } from "@aov/ui/lib/change-kinds"
import { changeSetKind } from "@aov/ui/lib/hero-history"
import { cn } from "@aov/ui/lib/utils"
import { backendRequest } from "@/app/auth/session"
import { createPublishingApi, publishingKeys } from "@/lib/api/publishing-api"
import { HeroAsset } from "../editing/hero-asset"
import { selectCatalogRevisions } from "../../model/catalog/catalog-data"
import { changeFormNote } from "../../model/hero-forms-model"
import type { PublicationOverview } from "../../api/publication-overview"
import { changeTone, useChangeColors } from "./change-color-preferences"
import { ChangeKindBadge } from "./hero-change-badges"
import { HeroFixList } from "./hero-fix-list"
import { ChangeLines, type RecordedChangeSet } from "./patch-change-lines"

interface NotesHero {
  name: string
  iconAssetId?: string | null
}

const api = createPublishingApi(backendRequest)

/**
 * The hero content a change set is read against: the revision it led to, or the one in force at the patch. It names the
 * skills of the changes and draws their icons. Shared by the notes and the change sheet, so each is fetched once.
 */
export function useHeroAtPatch(
  change: Pick<RecordedChangeSet, "heroId" | "toHeroRevisionId"> | null | undefined,
  overview: PublicationOverview,
  variantId: string,
  enabled = true,
) {
  const heroId = change?.heroId ?? ""
  const revisions = useQuery({
    queryKey: publishingKeys.revisions(heroId),
    queryFn: () => api.revisions(heroId),
    enabled: enabled && !!change && !change.toHeroRevisionId,
    staleTime: 30000,
  })
  const revisionId =
    change?.toHeroRevisionId ??
    selectCatalogRevisions(revisions.data ?? [], overview, { seasonId: "", variantId })[0]?.id
  const reference = useQuery({
    queryKey: publishingKeys.preview(heroId, revisionId ?? ""),
    queryFn: () => api.read(heroId, revisionId!),
    enabled: enabled && !!change && !!revisionId,
    staleTime: 60000,
  })
  return { revisionId, reference }
}

/** True once the element comes near the screen, so a long patch reads each hero only when it is about to be seen. */
function useNearScreen<T extends Element>() {
  const ref = useRef<T>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (near || !element) return
    if (typeof IntersectionObserver === "undefined") {
      setNear(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setNear(true)
      },
      { rootMargin: "800px 0px" },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [near])
  return [ref, near] as const
}

const cardId = (change: RecordedChangeSet) => `patch-hero-${change.id}`

/**
 * A patch's hero changes the way the Wiki's patch page lists them: the kinds to filter by, then one card per hero with
 * its assessment, the summary, the developer's reason and every change under its skill. A wide page keeps an index of
 * the heroes beside the cards. Assessing and editing stay on the change sheet each card opens.
 */
export function HeroPatchNotes({
  rows,
  fixes,
  heroById,
  overview,
  variantId,
  locale,
  canEdit,
  onOpen,
}: {
  rows: RecordedChangeSet[]
  fixes: RecordedChangeSet[]
  heroById: Map<string, NotesHero>
  overview: PublicationOverview
  variantId: string
  locale: string
  canEdit: boolean
  onOpen: (change: RecordedChangeSet) => void
}) {
  const [filter, setFilter] = useState<string | null>(null)
  const kindOf = (change: RecordedChangeSet) => changeSetKind(change) ?? ""
  const kinds = countChangeKinds(rows.map(kindOf))
  const shown = filter && kinds.some((entry) => entry.kind === filter) ? filter : null
  const jump = (change: RecordedChangeSet) => {
    if (shown && kindOf(change) !== shown) setFilter(null)
    // The card may only now be shown again, so it is looked up after the filter has let it back.
    requestAnimationFrame(() => {
      const card = document.getElementById(cardId(change))
      card?.scrollIntoView({ behavior: "smooth", block: "start" })
      card?.focus({ preventScroll: true })
    })
  }
  return (
    <div className="@container/notes min-w-0">
      <div className="grid min-w-0 gap-6 @min-[1000px]/notes:grid-cols-[minmax(0,1fr)_200px]">
        <div className="grid min-w-0 content-start gap-3">
          {kinds.length > 1 && (
            <div role="group" aria-label="Lọc theo đánh giá" className="flex flex-wrap gap-1.5">
              <FilterChip pressed={!shown} onClick={() => setFilter(null)} count={rows.length}>
                Tất cả
              </FilterChip>
              {kinds.map(({ kind, count }) => (
                <FilterChip
                  key={kind}
                  kind={kind}
                  pressed={shown === kind}
                  onClick={() => setFilter(shown === kind ? null : kind)}
                  count={count}
                >
                  {changeKindLabel(kind, locale)}
                </FilterChip>
              ))}
            </div>
          )}
          {rows.map((change) => (
            <HeroNotesCard
              key={change.id}
              change={change}
              kind={kindOf(change)}
              hero={heroById.get(change.heroId)}
              formNote={changeFormNote(change, rows, (id) => heroById.get(id)?.name)}
              overview={overview}
              variantId={variantId}
              locale={locale}
              canEdit={canEdit}
              hidden={!!shown && kindOf(change) !== shown}
              onOpen={() => onOpen(change)}
            />
          ))}
          {fixes.length > 0 && (
            <div className="mt-2">
              <HeroFixList rows={fixes} heroById={heroById} onOpen={onOpen} />
            </div>
          )}
        </div>
        <PatchIndex rows={rows} fixes={fixes} heroById={heroById} kindOf={kindOf} onJump={jump} onOpen={onOpen} />
      </div>
    </div>
  )
}

function FilterChip({
  kind,
  pressed,
  count,
  onClick,
  children,
}: {
  kind?: string
  pressed: boolean
  count: number
  onClick: () => void
  children: string
}) {
  const Icon = kind ? changeKindIcon(kind) : undefined
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
        pressed
          ? "border-foreground/30 bg-foreground/5 text-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {Icon && <Icon aria-hidden className="size-4" />}
      {children}
      <span className="text-xs tabular-nums">{count}</span>
    </button>
  )
}

function HeroNotesCard({
  change,
  kind,
  hero,
  formNote,
  overview,
  variantId,
  locale,
  canEdit,
  hidden,
  onOpen,
}: {
  change: RecordedChangeSet
  kind: string
  hero?: NotesHero
  /** Which form the change is of, or that it is the part the forms share. */
  formNote: string | null
  overview: PublicationOverview
  variantId: string
  locale: string
  canEdit: boolean
  hidden: boolean
  onOpen: () => void
}) {
  const [ref, near] = useNearScreen<HTMLElement>()
  const { reference } = useHeroAtPatch(change, overview, variantId, near)
  const nameId = useId()
  const name = hero?.name ?? change.heroCode
  const count = change.changes.length
  const openLabel = canEdit ? "Đánh giá, sửa" : "Chi tiết"
  const heroPage = change.toHeroRevisionId
    ? `/hero/${change.heroId}?revision=${change.toHeroRevisionId}`
    : `/hero/${change.heroId}?view=patch&atPatch=${variantId}`
  return (
    <article
      ref={ref}
      id={cardId(change)}
      tabIndex={-1}
      aria-labelledby={nameId}
      hidden={hidden}
      className="min-w-0 scroll-mt-4 rounded-xl border bg-card outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      <header className="flex items-start gap-3 p-3 sm:p-4 sm:pb-3">
        <HeroAsset id={hero?.iconAssetId} alt="" className="size-11 shrink-0 rounded-lg" frameAspectRatio={1} />
        <div className="grid min-w-0 flex-1 gap-1">
          <h4 id={nameId} className="text-base leading-6 font-semibold break-words">
            {name}
          </h4>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {change.introducesHero && kind !== "RELEASE" && <ChangeKindBadge kind="RELEASE" />}
            {kind && <ChangeKindBadge kind={kind} />}
            {formNote && <span className="type-meta rounded-md bg-muted px-1.5">{formNote}</span>}
            <span className="type-meta">{count} thay đổi</span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button type="button" variant="ghost" size="sm" onClick={onOpen} aria-label={`${openLabel} ${name}`}>
            {canEdit && <Pencil aria-hidden />}
            <span className="max-sm:sr-only">{openLabel}</span>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link to={heroPage} aria-label={`Trang tướng ${name}`}>
              <span className="max-sm:sr-only">Trang tướng</span>
              <ArrowUpRight aria-hidden />
            </Link>
          </Button>
        </div>
      </header>
      <div className="grid min-w-0 gap-3 px-3 pb-3 sm:px-4 sm:pb-4">
        {change.summary && (
          <p className="type-body" lang={change.actualLocale ?? undefined}>
            {change.summary}
          </p>
        )}
        <ReasonQuote reason={change.reason} kind={kind} />
        {count > 0 && (
          <ChangeLines
            changes={change.changes}
            content={reference.data?.content}
            heroId={change.heroId}
            locale={locale}
            brief
          />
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

/** On a wide page, every hero of the patch beside the cards, with its assessment; an entry leads to its card. */
function PatchIndex({
  rows,
  fixes,
  heroById,
  kindOf,
  onJump,
  onOpen,
}: {
  rows: RecordedChangeSet[]
  fixes: RecordedChangeSet[]
  heroById: Map<string, NotesHero>
  kindOf: (change: RecordedChangeSet) => string
  onJump: (change: RecordedChangeSet) => void
  /** A fix has no card of its own: its entry opens its sheet. */
  onOpen: (change: RecordedChangeSet) => void
}) {
  const groups = [
    { title: "Tướng", list: rows, fix: false },
    { title: "Sửa lỗi và tối ưu", list: fixes, fix: true },
  ].filter((group) => group.list.length)
  return (
    <nav
      aria-label="Tướng trong patch"
      className="sticky top-4 hidden max-h-[calc(100dvh-2rem)] content-start gap-4 self-start overflow-y-auto @min-[1000px]/notes:grid"
    >
      <p className="type-meta">Trong patch này</p>
      {groups.map(({ title, list, fix }) => (
        <section key={title} className="grid gap-1" aria-label={title}>
          <h4 className="type-label flex items-baseline gap-1.5">
            {title}
            <span className="text-xs text-muted-foreground tabular-nums">{list.length}</span>
          </h4>
          <ul className="grid gap-0.5">
            {list.map((change) => {
              const hero = heroById.get(change.heroId)
              const kind = fix ? "FIX" : kindOf(change)
              return (
                <li key={change.id}>
                  <button
                    type="button"
                    onClick={() => (fix ? onOpen(change) : onJump(change))}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <HeroAsset id={hero?.iconAssetId} alt="" className="size-6 shrink-0 rounded" frameAspectRatio={1} />
                    <span className="min-w-0 flex-1 truncate">{hero?.name ?? change.heroCode}</span>
                    {kind && <ChangeKindBadge kind={kind} compact className="size-6! border-0" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </nav>
  )
}
