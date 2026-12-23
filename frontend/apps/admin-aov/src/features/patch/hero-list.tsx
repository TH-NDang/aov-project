import { useState, type RefObject } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { ListOrdered, Loader2, Plus } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { isApiError } from "@/lib/api/errors"
import { publishingKeys } from "@/lib/api/publishing-api"
import { orderHeroChanges } from "@/features/publishing/api/hero-changes-api"
import { HeroAsset } from "@/features/publishing/components/editing/hero-asset"
import type { RecordedChangeSet } from "@/features/publishing/components/patch-changes/patch-change-lines"
import { WarehouseOrderPicker } from "@/features/warehouse/components/secondary/warehouse-order-picker"
import { EntryPicker, type PatchEntry } from "./entry-picker"
import type { HeroGroup } from "./hero-groups"
import type { HeroDraftEntry } from "./use-hero-drafts"
import "./hero-list.css"

/** The patch's heroes by what it did to them, and the way to add one. */
export function HeroList({
  listRef,
  groups,
  selected,
  drafts,
  entryOf,
  noteOf,
  onOpen,
  lead,
}: {
  listRef: RefObject<HTMLDivElement | null>
  groups: readonly HeroGroup[]
  selected?: string
  drafts: ReadonlyMap<string, HeroDraftEntry>
  entryOf: (heroId: string) => PatchEntry
  /** Which form a change is of, where one hero has several. */
  noteOf: (change: RecordedChangeSet) => string | null
  onOpen: (heroId: string) => void
  lead?: React.ReactNode
}) {
  return (
    <div ref={listRef}>
      {lead && <div className="phl-lead">{lead}</div>}
      {groups.map(({ title, heroes }) => (
        <section key={title} aria-label={title}>
          <h2 className="phl-title type-meta">
            {title} <span className="tabular-nums">{heroes.length}</span>
          </h2>
          <ul>
            {heroes.map(({ heroId, change }) => {
              const { name, iconAssetId } = entryOf(heroId)
              const draft = drafts.get(heroId)
              const note = change && noteOf(change)
              return (
                <li key={heroId}>
                  <button
                    type="button"
                    data-hero={heroId}
                    aria-current={heroId === selected ? "true" : undefined}
                    className="phl-hero"
                    onClick={() => onOpen(heroId)}
                  >
                    <HeroAsset id={iconAssetId} alt="" className="size-9 shrink-0 rounded-lg" frameAspectRatio={1} />
                    <span className="phl-name">
                      <span className="type-label block">{name}</span>
                      {note && <span className="type-meta block">{note}</span>}
                    </span>
                    <DraftMark entry={draft} />
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

function DraftMark({ entry }: { entry?: HeroDraftEntry }) {
  if (entry?.saving)
    return <Loader2 role="img" aria-label="Đang lưu" className="size-4 animate-spin text-muted-foreground" />
  if (!entry?.dirty) return null
  const label = entry.error ? "Chưa lưu được" : "Chưa lưu"
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      data-failed={!!entry.error || undefined}
      className="phl-unsaved"
    />
  )
}

/** Finds a hero to write about; one the patch already holds is opened. */
export function HeroAdd({
  heroes,
  recorded,
  open,
  onOpenChange,
  onPick,
}: {
  heroes: readonly PatchEntry[]
  recorded: ReadonlySet<string>
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (heroId: string) => void
}) {
  return (
    <EntryPicker
      title="Thêm tướng"
      trigger={
        <Button type="button" variant="outline">
          <Plus aria-hidden /> Thêm tướng
        </Button>
      }
      entries={heroes}
      note={(hero) => (recorded.has(hero.id) ? "Đã có" : null)}
      open={open}
      onOpenChange={onOpenChange}
      onPick={onPick}
    />
  )
}

/** Arranges the heroes for Admin and the Wiki. One recorded later goes first until the next arrangement. */
export function HeroOrder({
  variantId,
  changes,
  entryOf,
}: {
  variantId: string
  changes: readonly RecordedChangeSet[]
  entryOf: (heroId: string) => PatchEntry
}) {
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const refresh = () => client.invalidateQueries({ queryKey: publishingKeys.allPatchChanges })
  return (
    <>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        aria-label="Sắp xếp tướng"
        title="Sắp xếp tướng"
        onClick={() => setOpen(true)}
      >
        <ListOrdered aria-hidden />
      </Button>
      <WarehouseOrderPicker
        hideTrigger
        label="Sắp xếp tướng"
        open={open}
        onOpenChange={setOpen}
        items={changes.map((change) => {
          const { name, iconAssetId } = entryOf(change.heroId)
          return { id: change.id, name, iconAssetId: iconAssetId ?? null }
        })}
        onSave={async (changeSetIds) => {
          try {
            await orderHeroChanges(variantId, changeSetIds)
          } catch (cause) {
            if (!isApiError(cause, "HERO_PATCH_CHANGE_CONFLICT")) throw cause
            await refresh()
            throw new Error("Danh sách tướng vừa đổi. Đóng hộp này rồi mở lại để sắp xếp theo danh sách mới.")
          }
          await refresh()
        }}
      />
    </>
  )
}
