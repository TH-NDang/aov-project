import { useId, useRef, useState } from "react"
import { BadgeCheck, Flag, Image as ImageIcon, ImagePlus, MessageSquareText, MoreHorizontal } from "lucide-react"
import { BuildFitNotes } from "@aov/ui/components/build-fit-notes"
import { Button } from "@aov/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/dropdown-menu"
import { Textarea } from "@aov/ui/components/textarea"
import { useKeptFits } from "@aov/ui/hooks/use-kept-fits"
import { buildFitWarnings } from "@aov/ui/lib/build-fit"
import { EditOnClick } from "@/components/edit-on-click"
import type { SourceUrls } from "../files/source-links"
import { BuildEvidence } from "./build-evidence"
import { BuildPieces } from "./build-pieces"
import type { BuildReferences } from "./build-references"
import type { BuildHero } from "./builds-api"
import { draftOf, heroName, missingParts, setName, type BuildDraft, type BuildSet } from "./builds-model"
import type { BuildFitFacts } from "./use-build-fit"
import type { BuildPictures } from "./use-build-pictures"
import "./build-set.css"

/** Changes a set of builds; `done` is said once it is saved. */
export type ChangeSet = (set: BuildSet, to: (draft: BuildDraft) => BuildDraft, done: string) => void

/**
 * One build of a hero, or several that hold the same: its pieces, what looks out of place in it, and the screenshot it
 * was read from. A build still in review opens with its screenshot beside it.
 */
export function BuildSetView({
  set,
  hero,
  references,
  fit,
  urls,
  withArcana,
  pictures,
  onChange,
}: {
  set: BuildSet
  hero: BuildHero
  references: BuildReferences
  fit: BuildFitFacts
  urls: SourceUrls
  withArcana: boolean
  pictures: BuildPictures
  /** None for a reader. */
  onChange?: ChangeSet
}) {
  const titleId = useId()
  const [first] = set.builds
  const draft = draftOf(first!)
  const review = draft.needsReview
  const missing = missingParts(draft)
  const [shown, setShown] = useState(review)
  const [noting, setNoting] = useState(false)
  const toNote = useRef(false)
  const name = setName(set)
  const stored = set.builds.filter((build) => !!build.imageId && !urls.failed(build.imageId))
  const of = { hero, build: first! }
  return (
    <section
      aria-labelledby={titleId}
      className="bst-set"
      data-review={review || undefined}
      tabIndex={-1}
      onDragOver={(event) => {
        if (onChange && event.dataTransfer.types.includes("Files")) event.preventDefault()
      }}
      onDrop={(event) => {
        if (!onChange) return
        event.preventDefault()
        pictures.add([...event.dataTransfer.files], of)
      }}
    >
      <header className="bst-head">
        <h2 id={titleId} className="type-section-title">
          {name}
        </h2>
        {set.builds.length > 1 && <span className="type-meta">giống nhau</span>}
        {review && (
          <span className="bst-review type-label">
            <Flag aria-hidden className="size-4" />
            {missing.length ? `Còn thiếu ${missing.join(", ")}` : "Chờ duyệt"}
          </span>
        )}
        <span className="ml-auto flex items-center gap-1">
          {stored.length > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-expanded={shown}
              className="text-muted-foreground aria-expanded:bg-muted aria-expanded:text-foreground"
              onClick={() => setShown(!shown)}
            >
              <ImageIcon /> Ảnh gốc
            </Button>
          ) : (
            // A build is reviewed against its picture, so one that waits says plainly that it has none.
            onChange &&
            review && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={pictures.busy}
                onClick={() => pictures.pick(of)}
              >
                <ImagePlus /> Thêm ảnh gốc
              </Button>
            )
          )}
          {onChange && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  className="text-muted-foreground"
                  aria-label={`Thao tác với ${name}`}
                >
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                // The field takes the focus only once the menu has let go of it.
                onCloseAutoFocus={(event) => {
                  if (!toNote.current) return
                  event.preventDefault()
                  toNote.current = false
                  setNoting(true)
                }}
              >
                <DropdownMenuItem
                  onSelect={() => {
                    toNote.current = true
                  }}
                >
                  <MessageSquareText /> Ghi chú
                </DropdownMenuItem>
                {!review && !stored.length && (
                  <DropdownMenuItem disabled={pictures.busy} onSelect={() => pictures.pick(of)}>
                    <ImagePlus /> Thêm ảnh gốc
                  </DropdownMenuItem>
                )}
                {!review && (
                  <DropdownMenuItem
                    onSelect={() => onChange(set, (now) => ({ ...now, needsReview: true }), `Đã để ${name} chờ duyệt`)}
                  >
                    <Flag /> Để duyệt lại
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {onChange && review && !missing.length && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-approve
              onClick={() => onChange(set, (now) => ({ ...now, needsReview: false }), `Đã duyệt ${name}`)}
            >
              <BadgeCheck /> Duyệt
            </Button>
          )}
        </span>
      </header>
      <div className="bst-body" data-evidence={(shown && stored.length > 0) || undefined}>
        <div className="grid min-w-0 content-start gap-4">
          <BuildPieces
            name={name}
            draft={draft}
            references={references}
            withArcana={withArcana}
            onChange={onChange && ((to, part) => onChange(set, to, `Đã đổi ${part} của ${name}`))}
          />
          <FitNotes draft={draft} hero={hero} fit={fit} scope={`build:${first!.id}`} />
          <Note
            note={draft.note}
            editing={noting}
            onEdit={onChange && (() => setNoting(true))}
            onDone={(note) => {
              setNoting(false)
              if (note !== draft.note) onChange?.(set, (now) => ({ ...now, note }), `Đã ghi chú ${name}`)
            }}
          />
        </div>
        {shown && stored.length > 0 && (
          <div className="bst-pictures">
            {stored.map((build) => (
              <BuildEvidence
                key={build.imageId}
                build={{ ...build, imageId: build.imageId! }}
                named={stored.length > 1}
                urls={urls}
                busy={pictures.busy}
                onReplace={onChange && (() => pictures.pick({ hero, build }))}
                onRemove={onChange && (() => pictures.remove({ hero, build }))}
              />
            ))}
          </div>
        )}
      </div>
    </section>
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
  hero: BuildHero
  fit: BuildFitFacts
  scope: string
}) {
  const { kept, keep, showKept } = useKeptFits(scope)
  if (!fit.ready) return null
  const warnings = buildFitWarnings({
    kit: fit.kit(hero.heroCode),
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
      names={fit.names(heroName(hero))}
      kept={kept}
      onKeep={keep}
      onShowKept={showKept}
    />
  )
}

function Note({
  note,
  editing,
  onEdit,
  onDone,
}: {
  note: string
  editing: boolean
  onEdit?: () => void
  onDone: (note: string) => void
}) {
  if (!editing)
    return note ? (
      <EditOnClick onEdit={onEdit} className="type-body text-muted-foreground">
        {note}
      </EditOnClick>
    ) : null
  return (
    <Textarea
      autoFocus
      rows={2}
      aria-label="Ghi chú"
      defaultValue={note}
      onFocus={(event) => event.target.setSelectionRange(note.length, note.length)}
      onBlur={(event) => onDone(event.target.value.trim())}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.currentTarget.value = note
        if (event.key !== "Escape" && !(event.key === "Enter" && (event.ctrlKey || event.metaKey))) return
        event.stopPropagation()
        event.currentTarget.blur()
      }}
    />
  )
}
