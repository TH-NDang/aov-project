import { useId, useState } from "react"
import { Plus } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@aov/ui/components/sheet"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { Button } from "@aov/ui/components/button"
import { NativeSelect } from "@/components/native-select"
import type { PublicationOverview, Variant } from "@/features/publishing/api/publication-overview"
import { SharedPatchSetup } from "@/features/publishing/components/setup/shared-version-setup"
import { publishingKeys } from "@/lib/api/publishing-api"
import { newestPatches } from "./post-groups"
import "./queue-choice.css"

/** How many patches back the list of others goes; older ones no longer get new posts. */
const OTHERS = 12

/**
 * Where the posts are recorded. The value is the patch, an empty string for posts that belong to none, or null while
 * nothing fits and the editor has to say.
 */
export function PostTarget({
  overview,
  suggested,
  value,
  onChange,
}: {
  overview: PublicationOverview
  suggested?: Variant
  value: string | null
  onChange: (value: string) => void
}) {
  const client = useQueryClient()
  const name = useId()
  const [creating, setCreating] = useState(false)
  const others = newestPatches(overview)
    .filter((variant) => variant.id !== suggested?.id)
    .slice(0, OTHERS)
  const other = others.find((variant) => variant.id === value)
  const season = (variant: Variant) => overview.seasons.find((entry) => entry.id === variant.seasonId)?.displayName

  return (
    <fieldset className="tdy-choices">
      <legend className="type-label">Ghi vào</legend>
      {suggested && (
        <Choice
          name={name}
          checked={value === suggested.id}
          onChoose={() => onChange(suggested.id)}
          title={suggested.patchTitle || suggested.patchCode}
          note={
            suggested.testOpenedOn && !other
              ? `Thử nghiệm từ ${formatCalendarDate(suggested.testOpenedOn)}`
              : season(suggested)
          }
        />
      )}
      {others.length > 0 && (
        <div className="tdy-choice" data-checked={!!other || undefined}>
          <input
            type="radio"
            name={name}
            aria-label="Patch khác"
            checked={!!other}
            onChange={() => onChange(others[0]!.id)}
          />
          <NativeSelect
            aria-label="Chọn patch khác"
            value={other?.id ?? ""}
            onChange={(event) => event.target.value && onChange(event.target.value)}
          >
            <option value="">{suggested ? "Patch khác" : "Chọn patch"}</option>
            {others.map((variant) => (
              <option key={variant.id} value={variant.id}>
                {[variant.patchTitle || variant.patchCode, season(variant)].filter(Boolean).join(", ")}
              </option>
            ))}
          </NativeSelect>
          <Button type="button" variant="ghost" size="sm" aria-haspopup="dialog" onClick={() => setCreating(true)}>
            <Plus aria-hidden /> Patch mới
          </Button>
        </div>
      )}
      <Choice name={name} checked={value === ""} onChoose={() => onChange("")} title="Không ghi vào patch" />

      <Sheet open={creating} onOpenChange={setCreating}>
        <SheetContent className="sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Tạo patch</SheetTitle>
            <SheetDescription>Tạo xong, các bài này được ghi làm nguồn của patch.</SheetDescription>
          </SheetHeader>
          <div className="overflow-y-auto px-4 pb-6">
            <SharedPatchSetup
              onDone={() => {
                const now = client.getQueryData<PublicationOverview>(publishingKeys.overview)
                const made = now?.variants.find((variant) => !overview.variants.some((old) => old.id === variant.id))
                if (made) onChange(made.id)
                setCreating(false)
              }}
            />
          </div>
        </SheetContent>
      </Sheet>
    </fieldset>
  )
}

function Choice({
  name,
  checked,
  onChoose,
  title,
  note,
}: {
  name: string
  checked: boolean
  onChoose: () => void
  title: string
  note?: string
}) {
  return (
    <label className="tdy-choice" data-checked={checked || undefined}>
      <input type="radio" name={name} checked={checked} onChange={onChoose} />
      <span className="min-w-0">
        <span className="type-body tdy-name">{title}</span>
        {note && <span className="type-meta block">{note}</span>}
      </span>
    </label>
  )
}
