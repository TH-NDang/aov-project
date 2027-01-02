import { useEffect, useRef, useState, type ReactNode } from "react"
import { Search } from "lucide-react"
import { EntityReferencePeek } from "@aov/ui/components/entity-reference-peek"
import { GearReferenceIcon } from "@aov/ui/components/gear-reference-icon"
import { Input } from "@aov/ui/components/input"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/popover"
import { foldEntitySearch, type EntityReference } from "@aov/ui/lib/entity-rich-text"
import { cn } from "@aov/ui/lib/utils"
import { referenceName, type BuildKind, type BuildReferences } from "./build-references"
import "./reference-picker.css"

/** One reference icon in its socket, with its name as the tooltip; an empty slot shows an empty socket with "?". */
export function ReferenceIcon({
  kind,
  id,
  references,
  className = "size-10",
  untitled = false,
}: {
  kind: BuildKind
  id: string | null | undefined
  references: BuildReferences
  className?: string
  /** A card opens from it, which the browser's own tooltip would cover. */
  untitled?: boolean
}) {
  const entity = references.lookup(kind, id)
  const name = entity ? referenceName(entity) : id ? "Không còn trong danh mục" : "Chưa xác định"
  return (
    <span title={untitled ? undefined : name} className="inline-flex shrink-0">
      <GearReferenceIcon
        kind={kind}
        entity={entity}
        resolveIcon={references.resolveIcon}
        tone={kind === "enchantment" ? references.enchantmentTone(id) : undefined}
        mark="?"
        className={className}
      />
      <span className="sr-only">{name}</span>
    </span>
  )
}

const byFinger = () => !!window.matchMedia?.("(pointer: coarse)").matches

interface Shelf {
  name?: string
  entries: EntityReference[]
}

/**
 * The pictures of one kind, opened from the place they go to: items by the groups of the shop, the rest in one lot. A
 * press takes one and closes the list; typing narrows it by name.
 */
export function ReferencePicker({
  kind,
  value,
  references,
  label,
  onChange,
  filter,
  noteOf,
  trigger,
  order,
  required = false,
  peek = false,
}: {
  kind: BuildKind
  value: string | null
  references: BuildReferences
  label: string
  onChange: (id: string | null) => void
  filter?: (entity: EntityReference) => boolean
  /** A word under a picture, such as the slot an item stands in already. */
  noteOf?: (entity: EntityReference) => string | undefined
  /** What the button shows in place of the chosen reference's icon, such as an "add" sign. */
  trigger?: ReactNode
  /** The order of the list, where it is not by name, such as arcana that look alike side by side. */
  order?: (a: EntityReference, b: EntityReference) => number
  /** The place always holds something, so there is no way to empty it. */
  required?: boolean
  /** Under the mouse the place tells what it holds: its stats and what it does, not only its name. */
  peek?: boolean
}) {
  const [open, setOpen] = useState(false)
  const selected = references.lookup(kind, value)
  const title = trigger ? label : `${label}: ${referenceName(selected)}`
  const take = (id: string | null) => {
    setOpen(false)
    if (id !== value) onChange(id)
  }
  const told = peek ? selected : undefined
  const place = (
    <PopoverTrigger asChild>
      <button
        type="button"
        className={cn("rfp-place", kind !== "item" && !trigger && "rounded-full")}
        aria-label={title}
        title={told ? undefined : title}
      >
        {trigger ?? (
          <ReferenceIcon kind={kind} id={value} references={references} className="rfp-held" untitled={!!told} />
        )}
      </button>
    </PopoverTrigger>
  )
  return (
    <Popover open={open} onOpenChange={setOpen}>
      {told ? (
        <EntityReferencePeek entity={told} locale="vi-VN" resolveIcon={references.resolveIcon} disabled={open}>
          {place}
        </EntityReferencePeek>
      ) : (
        place
      )}
      <PopoverContent
        className="rfp-card"
        align="start"
        collisionPadding={12}
        aria-label={label}
        // A finger came for the pictures, which the keyboard of a phone would cover.
        onOpenAutoFocus={(event) => byFinger() && event.preventDefault()}
      >
        <Choices
          {...{ kind, value, references, label, filter, noteOf, order }}
          onTake={take}
          clearable={!!value && !trigger && !required}
        />
      </PopoverContent>
    </Popover>
  )
}

function Choices({
  kind,
  value,
  references,
  label,
  filter,
  noteOf,
  order,
  clearable,
  onTake,
}: Pick<
  Parameters<typeof ReferencePicker>[0],
  "kind" | "value" | "references" | "label" | "filter" | "noteOf" | "order"
> & { clearable: boolean; onTake: (id: string | null) => void }) {
  const [search, setSearch] = useState("")
  const list = useRef<HTMLDivElement>(null)
  // The one that stands there now is looked for first.
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: "center" })
  }, [])

  const query = foldEntitySearch(search.trim())
  const found = references.options[kind].filter(
    (entity) =>
      (!filter || filter(entity) || entity.id === value) &&
      (!query || foldEntitySearch(`${referenceName(entity)} ${entity.id}`).includes(query)),
  )
  const shelves = (
    kind === "item" ? shopShelves(found, references) : [{ entries: order ? found.sort(order) : found }]
  ).filter((shelf) => shelf.entries.length)
  const word = label.toLocaleLowerCase("vi")
  return (
    <>
      <div className="rfp-lead">
        <label className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus={!byFinger()}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || !query || !shelves.length) return
              event.preventDefault()
              onTake(shelves[0]!.entries[0]!.id)
            }}
            placeholder="Tìm theo tên"
            aria-label={`Tìm ${word}`}
            className="pl-8"
          />
        </label>
        {clearable && (
          <button type="button" className="rfp-clear type-label" onClick={() => onTake(null)}>
            Bỏ trống
          </button>
        )}
      </div>
      <div ref={list} className="rfp-list" role="listbox" aria-label={label}>
        {shelves.map((shelf) => (
          <div key={shelf.name ?? ""} role="group" aria-label={shelf.name}>
            {shelf.name && shelves.length > 1 && <p className="rfp-shelf type-meta">{shelf.name}</p>}
            <div className="rfp-tiles" data-names={kind === "arcana" ? "long" : undefined}>
              {shelf.entries.map((entity) => (
                <button
                  key={entity.id}
                  type="button"
                  role="option"
                  aria-selected={entity.id === value}
                  className="rfp-tile"
                  onClick={() => onTake(entity.id)}
                >
                  <GearReferenceIcon
                    kind={kind}
                    entity={entity}
                    resolveIcon={references.resolveIcon}
                    tone={kind === "enchantment" ? references.enchantmentTone(entity.id) : undefined}
                    defer
                    lit={entity.id === value}
                    className="size-10"
                  />
                  <span className="rfp-name">{referenceName(entity)}</span>
                  {noteOf?.(entity) && <span className="type-meta">{noteOf(entity)}</span>}
                </button>
              ))}
            </div>
          </div>
        ))}
        {!shelves.length && <p className="px-3 py-4 type-meta">Không tìm thấy</p>}
      </div>
    </>
  )
}

/** Items by the groups of the shop, in the shop's order; what has no group comes last. */
function shopShelves(found: EntityReference[], references: BuildReferences): Shelf[] {
  const rest = new Map(found.map((entity) => [entity.id, entity]))
  const shelves: Shelf[] = references.shop.map(({ name, ids }) => ({
    name,
    entries: ids.flatMap((id) => {
      const entity = rest.get(id)
      rest.delete(id)
      return entity ?? []
    }),
  }))
  return [...shelves, { name: "Chưa xếp nhóm", entries: [...rest.values()] }]
}
