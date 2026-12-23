import { useState, type ReactNode } from "react"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@aov/ui/components/command"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { HeroAsset } from "@/features/publishing/components/editing/hero-asset"
import { matchesQuery } from "@/lib/text"
import { PickerSurface } from "./picker-surface"

export interface PatchEntry {
  id: string
  name: string
  code?: string
  iconAssetId?: string | null
}

/** Finds a hero or an item by name and hands it over: type a few letters, then Enter. */
export function EntryPicker({
  title,
  trigger,
  entries,
  note,
  isDisabled,
  open,
  onOpenChange,
  onPick,
}: {
  title: string
  trigger: ReactNode
  entries: readonly PatchEntry[]
  /** What is worth knowing before an entry is picked, such as that the patch already has it. */
  note?: (entry: PatchEntry) => string | null
  isDisabled?: (entry: PatchEntry) => boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (id: string) => void
}) {
  return (
    <PickerSurface title={title} trigger={trigger} open={open} onOpenChange={onOpenChange}>
      <EntryList
        title={title}
        entries={entries}
        note={note}
        isDisabled={isDisabled}
        onPick={(id) => {
          onOpenChange(false)
          onPick(id)
        }}
      />
    </PickerSurface>
  )
}

function EntryList({
  title,
  entries,
  note,
  isDisabled,
  onPick,
}: Pick<Parameters<typeof EntryPicker>[0], "title" | "entries" | "note" | "isDisabled" | "onPick">) {
  const [query, setQuery] = useState("")
  const matches = entries.filter((entry) => matchesQuery(query, entry.name, entry.code))
  // Each row draws a picture, so the list grows as it is scrolled.
  const revealed = useRevealedRows(matches, query, 24)
  return (
    <Command label={title} shouldFilter={false}>
      <CommandInput aria-label={title} placeholder="Tìm tên" value={query} onValueChange={setQuery} />
      <CommandList label={title} className="max-h-[min(26rem,70dvh)]">
        <CommandEmpty>Không tìm thấy.</CommandEmpty>
        {revealed.rows.map((entry) => (
          <CommandItem key={entry.id} value={entry.id} disabled={isDisabled?.(entry)} onSelect={() => onPick(entry.id)}>
            <HeroAsset id={entry.iconAssetId} alt="" className="size-8 shrink-0 rounded-md" frameAspectRatio={1} />
            <span className="min-w-0 flex-1">{entry.name}</span>
            {note?.(entry) && <span className="type-meta">{note(entry)}</span>}
          </CommandItem>
        ))}
        <InfiniteScroll query={revealed.loader} label="Đang tải thêm" />
      </CommandList>
    </Command>
  )
}
