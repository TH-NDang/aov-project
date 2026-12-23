import { useState } from "react"
import { Check, ChevronDown, Plus } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@aov/ui/components/command"
import type { PublicationOverview, Variant } from "@/features/publishing/api/publication-overview"
import { commandFilter } from "@/lib/text"
import { patchName, patchState, patchesBySeason } from "./patch-names"
import { PickerSurface } from "./picker-surface"
import "./patch-picker.css"

/** The patch the page works on, and the way to any other: every patch under its season, found by day or by name. */
export function PatchPicker({
  data,
  variant,
  onPick,
  onCreate,
}: {
  data: PublicationOverview
  variant?: Variant
  onPick: (variant: Variant) => void
  /** Offered to editors who may add a patch or a season. */
  onCreate?: (what: "patch" | "season") => void
}) {
  const [open, setOpen] = useState(false)
  // The key a row is found by; the id keeps two patches of one day apart.
  const search = (patch: Variant, season?: string) =>
    [patchName(patch), patch.patchCode, patch.patchTitle, season, patch.id].filter(Boolean).join(" ")
  const create = (what: "patch" | "season") => {
    setOpen(false)
    onCreate?.(what)
  }
  const chosen = data.seasons.find((season) => season.id === variant?.seasonId)?.displayName
  return (
    <PickerSurface
      title="Chọn patch"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button
          type="button"
          variant="outline"
          className="ppk-trigger"
          aria-label={variant && `Patch ${patchName(variant)}, đổi patch`}
        >
          {variant ? patchName(variant) : "Chọn patch"}
          {variant?.patchTitle && <span className="ppk-title">{variant.patchTitle}</span>}
          <ChevronDown aria-hidden />
        </Button>
      }
    >
      <Command label="Chọn patch" defaultValue={variant && search(variant, chosen)} filter={commandFilter}>
        <CommandInput aria-label="Tìm patch" placeholder="Tìm ngày hoặc tên patch" />
        <CommandList label="Các patch" className="max-h-[min(26rem,60dvh)]">
          <CommandEmpty>Không có patch này.</CommandEmpty>
          {patchesBySeason(data).map(({ season, patches }) => (
            <CommandGroup key={season?.id ?? "none"} heading={season?.displayName ?? "Chưa gắn mùa"}>
              {patches.map((patch) => {
                const state = patchState(patch, data)
                return (
                  <CommandItem
                    key={patch.id}
                    className="ppk-item"
                    value={search(patch, season?.displayName)}
                    onSelect={() => {
                      onPick(patch)
                      setOpen(false)
                    }}
                  >
                    <span className="ppk-day">{patchName(patch)}</span>
                    <span className="ppk-name">{patch.patchTitle}</span>
                    {state && <span className="ppk-state type-meta">{state}</span>}
                    <Check aria-hidden className={patch.id === variant?.id ? undefined : "invisible"} />
                  </CommandItem>
                )
              })}
            </CommandGroup>
          ))}
        </CommandList>
        {onCreate && (
          <div className="ppk-foot">
            <Button type="button" variant="ghost" size="sm" onClick={() => create("patch")}>
              <Plus aria-hidden /> Tạo patch
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => create("season")}>
              <Plus aria-hidden /> Tạo mùa
            </Button>
          </div>
        )}
      </Command>
    </PickerSurface>
  )
}
