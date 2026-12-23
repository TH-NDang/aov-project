import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import { confirmAction } from "@/components/confirm-dialog"
import { DraftBar } from "@/components/draft-bar"
import { PublishButton } from "@/features/publishing/components/workspace/publish-button"
import { errorMessage } from "@/lib/api/errors"
import type { Versioned } from "./game-mode-api"
import type { RevisionDraft } from "./use-revision-draft"

/** What readers do not see yet of a mode, its guide or its map: dropped, kept as a draft or published from one place. */
export function RevisionBar<C>({
  current: { revision, hasPublished, missingFields },
  draft: { unsaved, drop, note, setNote, busy, save, discard },
  canPublish,
  label,
  onFix,
}: {
  current: Versioned<C>
  draft: RevisionDraft<C>
  canPublish: boolean
  /** Names a missing field by its path. */
  label: (path: string) => string
  /** Brings a missing field to hand. */
  onFix: (path: string) => void
}) {
  const open = revision.state === "DRAFT"
  if (!unsaved && !open) return null
  const send = (publish: boolean) =>
    save.mutate(
      { publish },
      {
        onSuccess: () => toast.success(publish ? "Đã xuất bản." : "Đã lưu nháp."),
        // A publish that fails says so beside its button.
        onError: (error) => publish || toast.error(errorMessage(error)),
      },
    )
  const askDiscard = async () => {
    const sure = await confirmAction({
      title: "Hủy bản nháp này?",
      description: hasPublished
        ? "Nội dung trong bản nháp sẽ mất. Bản đã xuất bản giữ nguyên."
        : "Nội dung trong bản nháp sẽ mất.",
      confirmLabel: "Hủy bản nháp",
      cancelLabel: "Giữ lại",
    })
    if (sure) discard.mutate(undefined, { onSuccess: () => toast.success("Đã hủy bản nháp.") })
  }
  return (
    <DraftBar
      state={unsaved ? "Chưa lưu" : `Bản nháp #${revision.revisionNo}`}
      unsaved={unsaved}
      drop={unsaved ? { label: "Bỏ", onClick: drop } : { label: "Hủy bản nháp", onClick: () => void askDiscard() }}
      note={note}
      onNote={setNote}
      disabled={busy}
    >
      <Button
        type="button"
        variant={canPublish ? "outline" : "default"}
        disabled={busy || !unsaved}
        onClick={() => send(false)}
      >
        {save.isPending && !save.variables.publish ? "Đang lưu…" : "Lưu nháp"}
      </Button>
      {canPublish && (
        <PublishButton
          busy={busy}
          publishing={save.isPending && save.variables.publish}
          // What is typed may fill what the saved draft lacks: the server says once it is saved.
          blockers={unsaved ? [] : missingFields.map((path) => ({ key: path, message: label(path) }))}
          onFix={({ key }) => onFix(key)}
          failure={save.error && save.variables?.publish ? errorMessage(save.error) : ""}
          onDismissFailure={save.reset}
          onPublish={() => send(true)}
        />
      )}
    </DraftBar>
  )
}
