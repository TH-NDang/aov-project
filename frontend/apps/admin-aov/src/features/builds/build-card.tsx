import { useState, type ReactNode } from "react"
import { BadgeCheck, ExternalLink, Flag, Pencil, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Switch } from "@aov/ui/components/switch"
import { Textarea } from "@aov/ui/components/textarea"
import { BuildFitNotes } from "@aov/ui/components/build-fit-notes"
import { useKeptFits } from "@aov/ui/hooks/use-kept-fits"
import { buildFitWarnings } from "@aov/ui/lib/build-fit"
import { itemFits } from "@aov/ui/lib/build-items"
import { cn } from "@aov/ui/lib/utils"
import { errorMessage } from "@/lib/api/errors"
import type { BuildFitFacts } from "./use-build-fit"
import { useSourceUrl } from "../files/source-links"
import type { Build } from "./builds-api"
import {
  PANEL,
  confirmBodyOf,
  draftOf,
  missingParts,
  panelImageStyle,
  reviewBodyOf,
  type BuildDraft,
} from "./builds-model"
import { ReferencePicker, type BuildReferences } from "./build-references"
import { BuildParts } from "./build-parts"
import { useReviewBuild } from "./use-builds"
import { BuildEnchantmentSet } from "./build-enchantment-set"
import { BuildArcanaPage } from "./build-arcana-page"

/**
 * One part of the build. The label sits beside the icons when the card is wide and above them when it is not, so the
 * icons always stay on one line instead of falling into a column.
 */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 @min-[40rem]/build:grid-cols-[5rem_minmax(0,1fr)] @min-[40rem]/build:items-center">
      <span className="type-label text-muted-foreground">{label}</span>
      <div className="flex flex-wrap items-center gap-1.5">{children}</div>
    </div>
  )
}

/** What looks out of place for the hero in a build (ADR-054); each warning can be kept as it is, in this browser. */
function FitNotes({
  draft,
  hero,
  fit,
  scope,
}: {
  draft: BuildDraft
  hero: FitHero
  fit: BuildFitFacts
  scope: string
}) {
  const { kept, keep, showKept } = useKeptFits(scope)
  if (!fit.ready) return null
  const warnings = buildFitWarnings({
    kit: fit.kit(hero.code),
    items: draft.items.map(fit.code),
    itemOf: fit.item,
    arcana: draft.arcana.map((entry) => ({ code: fit.code(entry.arcanaId) })),
    arcanaOf: fit.arcana,
    spellCode: fit.code(draft.spellId) ?? null,
  })
  return (
    <BuildFitNotes
      className="type-body"
      warnings={warnings}
      names={fit.names(hero.name)}
      kept={kept}
      onKeep={keep}
      onShowKept={showKept}
    />
  )
}

/** The hero a build is for, as the warnings name it. */
export interface FitHero {
  code: string | null
  name: string
}

function Editor({
  build,
  references,
  fit,
  hero,
  saving,
  error,
  onCancel,
  onSave,
}: {
  build: Build
  references: BuildReferences
  fit: BuildFitFacts
  hero: FitHero
  saving: boolean
  error: string | null
  onCancel: () => void
  onSave: (draft: BuildDraft) => void
}) {
  const [draft, setDraft] = useState(() => draftOf(build))
  const missing = missingParts(draft)
  const set = (change: Partial<BuildDraft>) => setDraft((current) => ({ ...current, ...change }))
  const at = <T,>(list: T[], index: number, value: T) =>
    list.map((entry, position) => (position === index ? value : entry))
  /** What the other item slots hold, beside which a slot's item must fit. */
  const held = (slot: number) =>
    draft.items.map((id, position) => (id && position !== slot ? { group: references.itemGroup(id) } : null))
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        onSave(draft)
      }}
    >
      <Row label="Trang bị">
        {draft.items.map((id, index) => (
          <ReferencePicker
            key={index}
            kind="item"
            value={id}
            references={references}
            label={`Trang bị ô ${index + 1}`}
            // No second pair of boots, jungle or support item beside the other slots, by the shared build rules.
            filter={(entity) => itemFits(held(index), { group: references.itemGroup(entity.id) })}
            onChange={(value) => set({ items: at(draft.items, index, value) })}
          />
        ))}
      </Row>
      {/* The set is built on the game's set screen, which only offers what the game allows in each slot. */}
      <div className="grid gap-1.5">
        <span className="type-label text-muted-foreground">Phù hiệu</span>
        <BuildEnchantmentSet value={draft.enchantments} onChange={(enchantments) => set({ enchantments })} />
      </div>
      {/* The page is filled color by color, as the shared page rules allow: ten pieces of each color. */}
      <Row label="Ngọc">
        <BuildArcanaPage value={draft.arcana} references={references} onChange={(arcana) => set({ arcana })} />
      </Row>
      <Row label="Phụ trợ">
        <ReferencePicker
          kind="spell"
          value={draft.spellId}
          references={references}
          label="Phụ trợ"
          round
          onChange={(spellId) => set({ spellId })}
        />
      </Row>
      <FitNotes draft={draft} hero={hero} fit={fit} scope={`build:${build.id}`} />
      <label className="grid gap-1.5">
        <span className="type-label text-muted-foreground">Ghi chú</span>
        <Textarea value={draft.note} rows={2} onChange={(event) => set({ note: event.target.value })} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 type-body">
          <Switch
            checked={!draft.needsReview}
            disabled={missing.length > 0 && draft.needsReview}
            onCheckedChange={(reviewed) => set({ needsReview: !reviewed })}
          />
          Đã duyệt
        </label>
        {missing.length > 0 && (
          <span className="type-meta text-muted-foreground">Còn thiếu {missing.join(", ")} nên vẫn chờ duyệt.</span>
        )}
        <div className="ml-auto flex gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            <X className="size-4" /> Hủy
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Đang lưu…" : "Lưu bộ"}
          </Button>
        </div>
      </div>
      {error && <p className="type-body text-destructive">{error}</p>}
    </form>
  )
}

/** The part of the screenshot with the build, cropped from the full image, which opens on its own when clicked. */
function Evidence({ imageId, label }: { imageId: string | null; label: string }) {
  const link = useSourceUrl(imageId)
  const [broken, setBroken] = useState(false)
  if (!imageId || !link.url || link.failed || broken)
    return (
      <div
        className="grid place-items-center rounded-md bg-muted type-meta text-muted-foreground"
        style={{ aspectRatio: `${PANEL.width} / ${PANEL.height}` }}
      >
        {!imageId ? "Không có ảnh" : link.failed || broken ? "Không mở được ảnh gốc" : ""}
      </div>
    )
  const url = link.url
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="group relative block overflow-hidden rounded-md bg-muted"
      style={{ aspectRatio: `${PANEL.width} / ${PANEL.height}` }}
      aria-label={`Mở ảnh gốc của ${label}`}
    >
      <img
        src={url}
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute max-w-none"
        style={panelImageStyle()}
        onError={() => {
          // An expired link is renewed and the picture loads again; a fresh one that fails is a broken picture.
          if (!link.retry()) setBroken(true)
        }}
      />
      <span className="absolute right-1.5 bottom-1.5 inline-flex items-center gap-1 rounded bg-background/85 px-1.5 py-0.5 type-meta opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
        <ExternalLink className="size-3.5" /> Ảnh gốc
      </span>
    </a>
  )
}

export function BuildCard({
  captureId,
  build,
  sameAs,
  references,
  fit,
  hero,
  withArcana,
  canWrite,
}: {
  captureId: string
  build: Build
  sameAs: number | undefined
  references: BuildReferences
  fit: BuildFitFacts
  hero: FitHero
  /** Whether the hero's builds have an arcana page at all, so the part is shown on every one of them. */
  withArcana: boolean
  canWrite: boolean
}) {
  const review = useReviewBuild(captureId)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const label = `bộ ${build.position}`
  const save = (body: Parameters<typeof review.mutate>[0]["body"], after?: () => void) => {
    setError(null)
    review.mutate(
      { buildId: build.id, body },
      { onSuccess: () => after?.(), onError: (failure) => setError(errorMessage(failure)) },
    )
  }
  // The card lays itself out by its own width, not the window's: beside the hero list it is often narrow even on a
  // large screen. The heading runs across the top; below it the build reads on the left and the screenshot part it
  // came from sits on the right, so the two can be compared at a glance.
  return (
    <article
      className={cn(
        "@container/build grid gap-3 rounded-lg border p-3",
        build.needsReview && "border-[var(--aov-warning)]",
      )}
      aria-label={`Bộ ${build.position}`}
    >
      <header className="flex flex-wrap items-center gap-2">
        <h3 className="type-section-title">Bộ {build.position}</h3>
        {build.needsReview ? (
          <span className="inline-flex items-center gap-1 type-meta text-[var(--aov-warning)]">
            <Flag className="size-3.5" /> Chờ duyệt
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 type-meta text-[var(--aov-success)]">
            <BadgeCheck className="size-3.5" /> {build.reviewedAt ? "Đã duyệt" : "Đọc chắc từ ảnh"}
          </span>
        )}
        {sameAs !== undefined && <span className="type-meta text-muted-foreground">Giống hệt bộ {sameAs}</span>}
        {!editing && (
          <div className="ml-auto flex gap-2">
            {build.needsReview && missingParts(draftOf(build)).length === 0 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!canWrite || review.isPending}
                onClick={() => save(confirmBodyOf(build))}
              >
                <BadgeCheck className="size-4" /> Xác nhận bộ
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!canWrite}
              onClick={() => {
                setError(null)
                setEditing(true)
              }}
            >
              <Pencil className="size-4" /> Sửa
            </Button>
          </div>
        )}
      </header>
      <div className="grid gap-4 @min-[28rem]/build:grid-cols-[minmax(0,1fr)_clamp(11rem,38%,20rem)]">
        <div className="grid min-w-0 content-start gap-3">
          {editing ? (
            <Editor
              key={build.version}
              build={build}
              references={references}
              fit={fit}
              hero={hero}
              saving={review.isPending}
              error={error}
              onCancel={() => setEditing(false)}
              onSave={(draft) => save(reviewBodyOf(build, draft), () => setEditing(false))}
            />
          ) : (
            <>
              <BuildParts parts={draftOf(build)} references={references} withArcana={withArcana} />
              <FitNotes draft={draftOf(build)} hero={hero} fit={fit} scope={`build:${build.id}`} />
              {build.note && <p className="type-body text-muted-foreground">{build.note}</p>}
              {error && <p className="type-body text-destructive">{error}</p>}
            </>
          )}
        </div>
        <div className="w-full max-w-xs justify-self-center @min-[28rem]/build:max-w-none">
          <Evidence imageId={build.imageId} label={label} />
        </div>
      </div>
    </article>
  )
}
