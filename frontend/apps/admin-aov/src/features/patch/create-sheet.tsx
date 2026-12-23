import { useQueryClient } from "@tanstack/react-query"
import { publishingKeys } from "@/lib/api/publishing-api"
import type { PublicationOverview, Variant } from "@/features/publishing/api/publication-overview"
import { SeasonSetup } from "@/features/publishing/components/setup/season-setup"
import { SharedPatchSetup } from "@/features/publishing/components/setup/shared-version-setup"
import { ToolSheet } from "@/components/tool-sheet"

export type Creating = "patch" | "season" | null

/** A new patch or season. A patch opens as soon as it is made, ready to be filled in. */
export function CreateSheet({
  creating,
  data,
  onClose,
  onMade,
}: {
  creating: Creating
  data: PublicationOverview
  onClose: () => void
  onMade: (patch: Variant) => void
}) {
  const client = useQueryClient()
  return (
    <ToolSheet title={creating === "season" ? "Tạo mùa" : "Tạo patch"} open={!!creating} onClose={onClose}>
      {creating === "season" && <SeasonSetup onDone={onClose} />}
      {creating === "patch" && (
        <SharedPatchSetup
          onDone={() => {
            const now = client.getQueryData<PublicationOverview>(publishingKeys.overview)
            const made = now?.variants.find((patch) => !data.variants.some((old) => old.id === patch.id))
            if (made) onMade(made)
            onClose()
          }}
        />
      )}
    </ToolSheet>
  )
}
