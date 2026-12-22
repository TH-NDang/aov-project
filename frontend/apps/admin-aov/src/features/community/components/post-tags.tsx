import { useMemo, useState } from "react"
import { Pencil, Plus, Tag, X } from "lucide-react"
import type { CommunityPost } from "@aov/community-contracts"
import { MAX_POST_SUBJECTS } from "@aov/community-contracts/post-subjects"
import { Button } from "@aov/ui/components/button"
import { EntityReferenceArtwork } from "@aov/ui/components/entity-reference-icon"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/popover"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@aov/ui/components/sheet"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import type { EntityReference } from "@aov/ui/lib/entity-rich-text"
import { readRunningText } from "@aov/ui/lib/running-text"
import { postText, subjectKeyOf, untaggedNames } from "../model/post-desk-model"
import { SubjectSearch } from "./subject-search"
import { subjectName, type PostNames } from "./use-post-names"

/** Names found in a post offered at most. */
const FOUND = 4

/**
 * What one post on the desk is about. On a wide screen each change saves at once: a tag comes off with its ×, the tag
 * button opens a search, and names the post already has wait as suggestions for one tap. On a phone the tags show as
 * they are and an edit button opens a sheet that keeps the changes until they are saved.
 */
export function PostTags({
  post,
  value,
  names,
  canWrite,
  saving,
  onSave,
}: {
  post: CommunityPost
  /** The tags as shown, the ones being saved included. */
  value: readonly string[]
  names: PostNames
  canWrite: boolean
  saving: boolean
  onSave: (subjects: string[]) => void
}) {
  const compact = usePageLayout() === "compact"
  const found = useFoundNames(post, value, names)
  if (compact)
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {value.map((key) => (
          <SubjectTag key={key} entity={names.of(key)} names={names} />
        ))}
        {!value.length && !canWrite && <span className="type-meta">Chưa gắn với mục nào.</span>}
        {canWrite && (
          <TagSheet post={post} value={value} names={names} saving={saving} onSave={onSave}>
            {found.length ? `Sửa thẻ (${found.length} gợi ý)` : "Sửa thẻ"}
          </TagSheet>
        )}
      </div>
    )
  return (
    <div className="grid gap-1.5">
      <TagRow value={value} names={names} disabled={!canWrite || saving} onChange={canWrite ? onSave : undefined} />
      {canWrite && (
        <Found
          found={found}
          disabled={saving || value.length >= MAX_POST_SUBJECTS}
          names={names}
          onAdd={(key) => onSave([...value, key])}
        />
      )}
    </div>
  )
}

/** The names a post has that it is not tagged with yet, once the name lists are read. */
function useFoundNames(post: CommunityPost, value: readonly string[], names: PostNames) {
  const text = postText(post)
  return useMemo(
    () => (names.references && text.trim() ? untaggedNames(readRunningText(text, names.references), value) : []),
    [names.references, text, value],
  )
}

/** The tags with their ×, and the tag button with its search while there is room for one more. */
function TagRow({
  value,
  names,
  disabled,
  onChange,
  searchInline,
}: {
  value: readonly string[]
  names: PostNames
  disabled: boolean
  /** Absent for a reader who may only look. */
  onChange?: (next: string[]) => void
  /** In the phone sheet the search stands open above the tags instead of in a popover. */
  searchInline?: boolean
}) {
  const [adding, setAdding] = useState(false)
  const room = value.length < MAX_POST_SUBJECTS
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {value.map((key) => (
        <SubjectTag
          key={key}
          entity={names.of(key)}
          names={names}
          disabled={disabled}
          onRemove={onChange && (() => onChange(value.filter((subject) => subject !== key)))}
        />
      ))}
      {!value.length && !onChange && <span className="type-meta">Chưa gắn với mục nào.</span>}
      {onChange && room && !searchInline && (
        <Popover open={adding} onOpenChange={setAdding}>
          <PopoverTrigger asChild>
            <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-primary" disabled={disabled}>
              <Plus className="size-3.5" /> Gắn
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 p-2">
            <SubjectSearch
              names={names}
              taken={value}
              autoFocus
              onClose={() => setAdding(false)}
              onPick={(key) => {
                onChange([...value, key])
                setAdding(false)
              }}
            />
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}

/** One tag: the picture and name of what the post is about, and its × when it may come off. */
function SubjectTag({
  entity,
  names,
  disabled,
  onRemove,
}: {
  /** Absent while the names load, or for something taken off the site since. */
  entity: EntityReference | undefined
  names: PostNames
  disabled?: boolean
  onRemove?: () => void
}) {
  const name = entity ? subjectName(entity) : names.loading ? "Đang tải…" : "Mục không còn trên trang"
  return (
    <span className="inline-flex h-7 max-w-60 items-center gap-1.5 rounded-full border bg-muted/40 pr-1 pl-1">
      {entity ? (
        <EntityReferenceArtwork entity={entity} resolveIcon={names.resolveIcon} className="size-5 rounded-full" />
      ) : (
        <Tag aria-hidden className="ml-1 size-3.5 text-muted-foreground" />
      )}
      <span className={entity ? "type-body truncate" : "type-meta truncate"}>{name}</span>
      {onRemove ? (
        <button
          type="button"
          className="grid size-5 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
          aria-label={`Bỏ thẻ ${name}`}
          disabled={disabled}
          onClick={onRemove}
        >
          <X className="size-3.5" />
        </button>
      ) : (
        <span className="w-1" />
      )}
    </span>
  )
}

/** Names the post has but is not tagged with, one tap each. */
function Found({
  found,
  names,
  disabled,
  onAdd,
}: {
  found: readonly EntityReference[]
  names: PostNames
  disabled: boolean
  onAdd: (key: string) => void
}) {
  if (!found.length) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="type-meta">Có trong bài:</span>
      {found.slice(0, FOUND).map((entity) => (
        <button
          key={subjectKeyOf(entity)}
          type="button"
          disabled={disabled}
          aria-label={`Gắn ${subjectName(entity)}`}
          className="inline-flex h-7 items-center gap-1.5 rounded-full border border-dashed px-2 text-sm text-muted-foreground hover:border-solid hover:text-foreground disabled:opacity-50"
          onClick={() => onAdd(subjectKeyOf(entity))}
        >
          <Plus aria-hidden className="size-3.5" />
          <EntityReferenceArtwork entity={entity} resolveIcon={names.resolveIcon} className="size-5 rounded-full" />
          {subjectName(entity)}
        </button>
      ))}
    </div>
  )
}

/** The phone's editor: a sheet with the search on top, the tags, the names found, and cancel / save. */
function TagSheet({
  post,
  value,
  names,
  saving,
  onSave,
  children,
}: {
  post: CommunityPost
  value: readonly string[]
  names: PostNames
  saving: boolean
  onSave: (subjects: string[]) => void
  children: string
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<string[]>([])
  const found = useFoundNames(post, draft, names)
  const room = draft.length < MAX_POST_SUBJECTS
  const changed = draft.join(" ") !== value.join(" ")
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-primary"
        onClick={() => {
          setDraft([...value])
          setOpen(true)
        }}
      >
        <Pencil className="size-3.5" /> {children}
      </Button>
      <SheetContent side="right" fitContent className="w-full gap-3 sm:max-w-md">
        <SheetHeader className="pb-0">
          <SheetTitle className="line-clamp-2">{post.title || post.body.slice(0, 80) || "Bài viết"}</SheetTitle>
          <SheetDescription>
            Gắn với tướng, đội, tuyển thủ, giải ({draft.length}/{MAX_POST_SUBJECTS})
          </SheetDescription>
        </SheetHeader>
        <div className="grid gap-3 px-4">
          {room && (
            <SubjectSearch names={names} taken={draft} onPick={(key) => setDraft((current) => [...current, key])} />
          )}
          <TagRow value={draft} names={names} disabled={saving} onChange={setDraft} searchInline />
          {room && (
            <Found
              found={found}
              names={names}
              disabled={saving}
              onAdd={(key) => setDraft((current) => [...current, key])}
            />
          )}
        </div>
        <SheetFooter className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            Hủy
          </Button>
          <Button
            type="button"
            disabled={!changed || saving}
            onClick={() => {
              onSave(draft)
              setOpen(false)
            }}
          >
            Lưu
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
