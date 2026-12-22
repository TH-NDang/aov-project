import type { CommunityProfile } from "@aov/community-contracts"
import { PageReferencePicker } from "@/features/community/components/page-reference-picker"

/**
 * An organization page, picked or created on the spot: the YouTube channel that broadcast a tournament or the owner of
 * a team.
 */
export function OrganizationPicker({
  label = "Kênh phát sóng",
  ...props
}: {
  label?: string
  value?: string | null
  actorKey: string
  canWrite: boolean
  onSelect: (profile: CommunityProfile | null) => void
}) {
  return <PageReferencePicker {...props} kind="ORGANIZATION" label={label} />
}
