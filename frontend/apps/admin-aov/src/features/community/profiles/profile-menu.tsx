import { useState } from "react"
import { Copy, Merge, Radio, Send, ShieldCheck, Trash2, Undo2 } from "lucide-react"
import { toast } from "sonner"
import { isCommunityProfile, type CommunityProfile } from "@aov/community-contracts"
import { DropdownMenuItem } from "@aov/ui/components/dropdown-menu"
import { confirmAction } from "@/components/confirm-dialog"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { ToolSheet } from "@/components/tool-sheet"
import type { Access } from "@/features/esports/pages/esports-shell"
import { MergePlayerSheet } from "../components/merge-player-sheet"
import { LiveBroadcast } from "./live-broadcast"
import { Representatives } from "./representatives"
import type { ProfileDraft } from "./use-profile-draft"

/** What is done to a whole profile now and then. */
export function ProfileMenu({
  page,
  draft: { withdraw, remove, busy, content },
  access: { canWrite, canPublish },
  locked,
  onPublish,
  onGone,
}: {
  page: CommunityProfile
  draft: ProfileDraft
  access: Access
  /** Something is not saved yet, which these would lose. */
  locked: boolean
  onPublish: () => void
  onGone: () => void
}) {
  const [open, setOpen] = useState<"people" | "live" | "merge" | null>(null)
  const { published, code, kind, entityId } = page
  const off = busy || locked
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code)
      toast.success(`Đã sao chép ${code}`)
    } catch {
      toast.error("Trình duyệt chặn sao chép.")
    }
  }
  const askWithdraw = async () => {
    const sure = await confirmAction({
      title: `Ngừng xuất bản “${content.name}”?`,
      description: "Người xem không mở được trang này nữa. Nội dung vẫn còn trong Admin.",
      confirmLabel: "Ngừng xuất bản",
    })
    if (sure) withdraw.mutate(undefined, { onSuccess: () => toast.success("Đã ngừng xuất bản.") })
  }
  const askRemove = async () => {
    const sure = await confirmAction({
      title: `Xóa bản nháp “${content.name || code}”?`,
      description: "Chỉ xóa được hồ sơ chưa từng xuất bản và chưa có người đại diện. Không hoàn tác được.",
      confirmLabel: "Xóa bản nháp",
    })
    if (sure) remove.mutate(undefined, { onSuccess: onGone })
  }
  return (
    <>
      <PageActionsMenu label="Thao tác hồ sơ">
        <DropdownMenuItem onSelect={() => void copyCode()}>
          <Copy /> <span className="truncate">Sao chép mã {code}</span>
        </DropdownMenuItem>
        {canPublish && published && (
          <DropdownMenuItem disabled={off} onSelect={onPublish}>
            <Send /> Xuất bản bản nháp
          </DropdownMenuItem>
        )}
        {canPublish && isCommunityProfile(kind) && (
          <>
            <DropdownMenuItem onSelect={() => setOpen("people")}>
              <ShieldCheck /> Người đại diện
            </DropdownMenuItem>
            {published && (
              <DropdownMenuItem onSelect={() => setOpen("live")}>
                <Radio /> Phát trực tiếp
              </DropdownMenuItem>
            )}
          </>
        )}
        {canWrite && kind === "PLAYER" && entityId && (
          <DropdownMenuItem disabled={off} onSelect={() => setOpen("merge")}>
            <Merge /> Gộp vào hồ sơ khác
          </DropdownMenuItem>
        )}
        {canPublish && published && (
          <DropdownMenuItem disabled={off} onSelect={() => void askWithdraw()}>
            <Undo2 /> Ngừng xuất bản
          </DropdownMenuItem>
        )}
        {canWrite && !published && (
          <DropdownMenuItem variant="destructive" disabled={off} onSelect={() => void askRemove()}>
            <Trash2 /> Xóa bản nháp
          </DropdownMenuItem>
        )}
      </PageActionsMenu>
      {open === "merge" && entityId && (
        <MergePlayerSheet playerId={entityId} name={content.name} onClose={() => setOpen(null)} />
      )}
      <ToolSheet title="Người đại diện" open={open === "people"} onClose={() => setOpen(null)}>
        <Representatives entry={page} />
      </ToolSheet>
      <ToolSheet title="Phát trực tiếp" open={open === "live"} onClose={() => setOpen(null)}>
        <LiveBroadcast entry={page} />
      </ToolSheet>
    </>
  )
}
