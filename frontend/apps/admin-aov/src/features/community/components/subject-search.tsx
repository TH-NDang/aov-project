import { useId, useMemo, useState } from "react"
import { Search } from "lucide-react"
import { EntityReferenceArtwork } from "@aov/ui/components/entity-reference-icon"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@aov/ui/components/input-group"
import { rankReferenceChoices, searchReferenceChoices } from "@aov/ui/lib/entity-rich-text-editor"
import { entityKindLabel } from "@aov/ui/lib/entity-rich-text"
import { cn } from "@aov/ui/lib/utils"
import { subjectKeyOf } from "../model/post-desk-model"
import { subjectName, type PostNames } from "./use-post-names"

/** Choices shown at most; a longer list asks for more letters. */
const CHOICES = 20

/**
 * A search over everything a post can be about: heroes, items, enchantments, arcana, spells, circuits, organizations, competitions, teams,
 * players and people. Arrow keys move through the choices, Enter takes one and Escape asks to close.
 */
export function SubjectSearch({
  names,
  taken,
  onPick,
  onClose,
  autoFocus,
  className,
}: {
  names: PostNames
  /** Subjects the post already has, left out of the choices. */
  taken: readonly string[]
  onPick: (key: string) => void
  onClose?: () => void
  autoFocus?: boolean
  className?: string
}) {
  const id = useId()
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const choices = useMemo(
    () =>
      query.trim()
        ? rankReferenceChoices(searchReferenceChoices(names.index, query), query)
            .filter((choice) => !taken.includes(subjectKeyOf(choice.entity)))
            .slice(0, CHOICES)
        : [],
    [names.index, query, taken],
  )
  const pick = (position: number) => {
    const choice = choices[position]
    if (!choice) return
    onPick(subjectKeyOf(choice.entity))
    setQuery("")
    setActive(0)
  }
  return (
    <div className={cn("grid gap-2", className)}>
      <InputGroup className="h-9">
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
        <InputGroupInput
          role="combobox"
          aria-label="Tìm để gắn"
          aria-expanded={choices.length > 0}
          aria-controls={`${id}-choices`}
          aria-activedescendant={choices.length ? `${id}-${active}` : undefined}
          autoFocus={autoFocus}
          placeholder="Tướng, đội, tuyển thủ, giải…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setActive(0)
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") setActive((at) => Math.min(at + 1, choices.length - 1))
            else if (event.key === "ArrowUp") setActive((at) => Math.max(at - 1, 0))
            else if (event.key === "Enter") pick(active)
            else if (event.key === "Escape" && onClose) onClose()
            else return
            event.preventDefault()
          }}
        />
      </InputGroup>
      {names.loading ? (
        <p role="status" className="type-meta px-1">
          Đang tải danh sách tên…
        </p>
      ) : query.trim() && !choices.length ? (
        <p className="type-meta px-1">Không tìm thấy.</p>
      ) : (
        <div id={`${id}-choices`} role="listbox" aria-label="Kết quả" className="grid max-h-72 gap-0.5 overflow-y-auto">
          {choices.map((choice, position) => (
            <button
              key={subjectKeyOf(choice.entity)}
              id={`${id}-${position}`}
              type="button"
              role="option"
              aria-selected={position === active}
              className="flex min-h-10 items-center gap-2.5 rounded-md px-2 text-left aria-selected:bg-muted"
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(position)}
              onClick={() => pick(position)}
            >
              <EntityReferenceArtwork
                entity={choice.entity}
                resolveIcon={names.resolveIcon}
                className="size-6 rounded-md"
              />
              <span className="type-body min-w-0 flex-1 truncate">{subjectName(choice.entity)}</span>
              <span className="type-meta shrink-0">{entityKindLabel(choice.entity.kind)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
