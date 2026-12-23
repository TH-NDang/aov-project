import { useState } from "react"
import { Plus } from "lucide-react"
import type { CommunityProfile, PersonRole, ProfileKind } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/dropdown-menu"
import { CreateProfileSheet } from "../components/create-profile-sheet"
import type { ProfilePart } from "../model/profile-lists"

type New = { label: string; kind: ProfileKind; roles?: PersonRole[] }

const KINDS: Record<ProfilePart, New[]> = {
  teams: [{ label: "Đội tuyển", kind: "TEAM" }],
  people: [
    { label: "Tuyển thủ", kind: "PLAYER" },
    { label: "Huấn luyện viên", kind: "PERSON", roles: ["COACH"] },
    { label: "Bình luận viên", kind: "PERSON", roles: ["CASTER"] },
    { label: "Nhà sáng tạo", kind: "PERSON", roles: ["CREATOR"] },
  ],
  units: [
    { label: "Tổ chức", kind: "ORGANIZATION" },
    { label: "Hệ thống giải", kind: "CIRCUIT" },
  ],
}

/** Starts a profile: at once where the list holds one kind, after asking which where it holds several. */
export function AddProfile({ part, onCreated }: { part: ProfilePart; onCreated: (page: CommunityProfile) => void }) {
  const [adding, setAdding] = useState<New | null>(null)
  const kinds = KINDS[part]
  const button = (
    <Button type="button" variant="outline" onClick={kinds.length === 1 ? () => setAdding(kinds[0]!) : undefined}>
      <Plus aria-hidden /> Thêm
    </Button>
  )
  return (
    <>
      {kinds.length === 1 ? (
        button
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>{button}</DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {kinds.map((kind) => (
              <DropdownMenuItem key={kind.label} onSelect={() => setAdding(kind)}>
                {kind.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {adding && (
        <CreateProfileSheet
          kind={adding.kind}
          initialRoles={adding.roles}
          onClose={() => setAdding(null)}
          onCreated={onCreated}
        />
      )}
    </>
  )
}
