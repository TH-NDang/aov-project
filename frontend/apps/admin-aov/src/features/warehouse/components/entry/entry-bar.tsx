import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import type { WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { confirmAction } from "@/components/confirm-dialog"
import { DraftBar } from "@/components/draft-bar"
import { errorMessage } from "@/lib/api/errors"
import { CAUSE_NAMES } from "@/lib/version-causes"
import type { Variant } from "../../../publishing/api/publication-overview"
import { DraftReasonSelect } from "../../../publishing/components/workspace/draft-reason-select"
import { PublishButton } from "../../../publishing/components/workspace/publish-button"
import type { ArmoryEdits, ArmoryReason } from "../../api/use-armory-edits"
import {
  DRAFT_CAUSES,
  PATCH_FIELD,
  armoryMissing,
  editProblems,
  mayLackPatch,
  missingBlocker,
  type ArmoryBlocker,
  type ArmoryPart,
} from "../../model/armory-check"
import type { ArmoryEntry } from "../../model/armory-list"
import { onlyWordsChanged } from "../../model/warehouse-draft-diff"
import { PatchSelect, patchName } from "../history/patch-select"

/** What an entry has that the Wiki does not show yet: dropped, kept as a draft or published from one place. */
export function EntryBar<K extends WarehouseKind>({
  kind,
  entry,
  edits,
  items,
  variants,
  canPublish,
  onFix,
  onDetails,
  onSent,
}: {
  kind: K
  /** The version the page works on, as the server has it. */
  entry: ArmoryEntry<K>
  edits: ArmoryEdits<K>
  items: readonly ArmoryEntry<"items">[]
  variants: readonly Variant[]
  canPublish: boolean
  onFix: (part: ArmoryPart) => void
  onDetails: () => void
  /** The version the server now has, which may be one of a later patch when that was the reason given. */
  onSent: (entry: ArmoryEntry<K>) => void
}) {
  const [picked, setPicked] = useState<ArmoryReason | null>(null)
  const { id, revision } = entry
  const edit = edits.edits.get(id)
  const draft = revision.state === "DRAFT"
  if (!edit && !draft) return null

  const reason = picked ?? {
    cause: edit && onlyWordsChanged(entry.content, edit.content) ? "TRANSLATION_UPDATE" : "CONTENT_CORRECTION",
    patchVariantId: null,
  }
  // Only the first draft of an entry says which patch its data is from; a later one takes it from what it was made on.
  const first = draft && revision.cause === "DATA_BASELINE" && !revision.sourceRevisionId
  const patchId = edit ? edit.patchId : revision.effectiveFromPatchVariantId
  const problems = edit ? editProblems(kind, id, edit.content, items) : []
  const blockers: ArmoryBlocker[] = edit
    ? [...problems, ...(first && !patchId && !mayLackPatch(kind, entry) ? [missingBlocker(PATCH_FIELD)] : [])]
    : armoryMissing(kind, entry).map((field) => missingBlocker(field))
  const failure = edits.publishDraft.error ?? (edits.send.variables?.publish ? edits.send.error : null)

  const send = (publish: boolean) =>
    edits.send.mutate(
      { ids: [id], reason, publish },
      {
        onSuccess: ([sent]) => {
          setPicked(null)
          if (sent) onSent(sent)
          toast.success(publish ? "Đã xuất bản." : "Đã lưu nháp.")
        },
        // A publish that fails says so beside its button.
        onError: (error) => publish || toast.error(errorMessage(error)),
      },
    )
  const saveDraft = () => {
    if (!problems.length) return send(false)
    toast.error(problems[0].message)
    if (problems[0].key !== "PATCH") onFix(problems[0].key)
  }
  const publish = () =>
    edit ? send(true) : edits.publishDraft.mutate(entry, { onSuccess: () => toast.success("Đã xuất bản.") })
  const discard = async () => {
    const sure = await confirmAction({
      title: "Hủy bản nháp này?",
      description: "Nội dung trong bản nháp sẽ mất. Bản đã xuất bản giữ nguyên.",
      confirmLabel: "Hủy bản nháp",
      cancelLabel: "Giữ lại",
    })
    if (sure) edits.discardDraft.mutate(entry, { onSuccess: () => toast.success("Đã hủy bản nháp.") })
  }
  const patch = variants.find((variant) => variant.id === patchId)
  return (
    <DraftBar
      state={edit ? "Chưa lưu" : `Bản nháp #${revision.revisionNo}`}
      unsaved={!!edit}
      onDetails={onDetails}
      drop={
        edit ? { label: "Bỏ", onClick: () => edits.drop(id) } : { label: "Hủy bản nháp", onClick: () => void discard() }
      }
      why={
        !draft ? (
          <DraftReasonSelect
            revision={revision}
            variants={variants}
            causes={DRAFT_CAUSES}
            value={reason}
            onChange={setPicked}
            disabled={edits.busy}
          />
        ) : first ? (
          <PatchSelect
            label="Áp dụng từ patch"
            empty={mayLackPatch(kind, entry) ? "Chưa rõ patch" : "Chọn patch"}
            className="min-w-0"
            rulesetId={revision.rulesetId}
            variants={variants}
            value={patchId}
            disabled={edits.busy}
            onChange={(next) => edits.change(entry, { patchId: next })}
          />
        ) : (
          <span className="truncate" title="Lý do của bản nháp">
            {revision.cause === "GAME_PATCH" && patch ? patchName(patch.patchCode) : CAUSE_NAMES[revision.cause]}
          </span>
        )
      }
      disabled={edits.busy}
    >
      <Button
        type="button"
        variant={canPublish ? "outline" : "default"}
        disabled={edits.busy || !edit}
        onClick={saveDraft}
      >
        {edits.send.isPending && !edits.send.variables.publish ? "Đang lưu…" : "Lưu nháp"}
      </Button>
      {canPublish && (
        <PublishButton
          busy={edits.busy}
          publishing={edits.publishDraft.isPending || (edits.send.isPending && !!edits.send.variables.publish)}
          blockers={blockers}
          onFix={({ key }) => key !== "PATCH" && onFix(key)}
          failure={failure ? errorMessage(failure) : ""}
          onDismissFailure={() => {
            edits.send.reset()
            edits.publishDraft.reset()
          }}
          onPublish={publish}
        />
      )}
    </DraftBar>
  )
}
