import { useEffect, useId, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { Kbd } from "@aov/ui/components/kbd"
import type { MediaSourceInput } from "@aov/ui/lib/media-credit"
import { NativeSelect } from "@/components/native-select"
import { errorMessage } from "@/lib/api/errors"
import { formatNumber } from "@/lib/text"
import {
  creditImages,
  recordedSources,
  type CreditTarget,
  type LibraryImage,
  type RecordedSource,
} from "../../api/image-library-api"
import { invalidateMediaAssets } from "../../api/media-cache"
import { creditOf, knownOrigin, type CreditDraft } from "../../model/image-library"
import { OwnerNameHints, OwnerNameInput } from "../owner-name-field"
import "./credit-form.css"

/** The tick boxes of the list belong to this form too, so Enter saves while the images are still being chosen. */
export const CREDIT_FORM = "credit-form"

const same = (one: RecordedSource, other: RecordedSource, ownerOnly: boolean) =>
  one.ownerName === other.ownerName && (ownerOnly || (one.label === other.label && one.type === other.type))

/** The sources to choose from, each once, with the one just used among them whatever kind of image it was for. */
function choicesOf(recorded: readonly RecordedSource[], used: RecordedSource | null, ownerOnly: boolean) {
  const all = used && !recorded.some((source) => same(source, used, ownerOnly)) ? [used, ...recorded] : recorded
  return all.filter((source, at) => all.findIndex((other) => same(source, other, ownerOnly)) === at)
}

export type CreditedImage = Pick<LibraryImage, "id" | "currentVersionId" | "semanticType" | "sources">

/**
 * One source with its owner for one image or many: one that was used before, or one typed here. The draft is kept by the
 * page, so image after image takes the same source with one key.
 */
export function CreditForm({
  images,
  draft,
  onDraft,
  action,
  takeFocus = false,
  onSaved,
  onCancel,
  cancelLabel = "Hủy",
}: {
  images: readonly CreditedImage[]
  draft: CreditDraft
  onDraft: (draft: CreditDraft) => void
  /** What the button does, such as crediting twelve images. */
  action: string
  takeFocus?: boolean
  onSaved?: (saved: ReadonlySet<string>) => void
  onCancel?: () => void
  cancelLabel?: string
}) {
  const client = useQueryClient()
  const name = useId()
  const form = useRef<HTMLFormElement>(null)
  const [problem, setProblem] = useState("")
  const kinds = new Set(images.map((image) => image.semanticType))
  const recorded = useQuery(recordedSources(kinds.size === 1 ? [...kinds][0]! : ""))
  const kept = images.filter(knownOrigin).length
  const ownerOnly = kept === images.length
  const choices = choicesOf(recorded.data ?? [], draft.used, ownerOnly)
  const typing = draft.typing || (recorded.isFetched && !choices.length)
  const typed = (patch: Partial<CreditDraft["typed"]>) => onDraft({ ...draft, typed: { ...draft.typed, ...patch } })

  const save = useMutation({
    mutationFn: ({ targets, source }: { targets: CreditTarget[]; source: MediaSourceInput }) =>
      creditImages(targets, source),
    onSuccess: async ({ saved, changed }, { source }) => {
      if (typing && !ownerOnly)
        onDraft({
          ...draft,
          typing: false,
          used: { type: source.type ?? "OTHER", label: source.label, ownerName: source.ownerName ?? "", images: 0 },
        })
      if (saved.length) toast.success(`Đã ghi nguồn ${formatNumber(saved.length)} ảnh.`)
      if (changed.length)
        toast.warning(`${formatNumber(changed.length)} ảnh vừa đổi phiên bản nên chưa ghi. Xem lại rồi ghi sau.`)
      onSaved?.(new Set(saved))
      await invalidateMediaAssets(client, [...saved, ...changed])
    },
    meta: { silent: true },
  })

  const focusChoice = () => form.current?.querySelector<HTMLElement>("input:checked, input, select")?.focus()
  useEffect(() => {
    if (takeFocus) focusChoice()
  }, [takeFocus])

  function submit() {
    if (save.isPending) return
    const credit = creditOf({ ...draft, typing }, ownerOnly)
    if ("problem" in credit) {
      setProblem(credit.problem)
      if (!typing) focusChoice()
      return
    }
    setProblem("")
    const targets = images.flatMap(({ id, currentVersionId }) =>
      currentVersionId ? [{ assetId: id, versionId: currentVersionId }] : [],
    )
    save.mutate({ targets, source: credit.source })
  }
  const failed = problem || (save.error ? errorMessage(save.error) : "")

  return (
    <form
      ref={form}
      id={CREDIT_FORM}
      className="crf"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        submit()
      }}
    >
      {!!choices.length && (
        <fieldset disabled={save.isPending} className="crf-choices">
          <legend className="type-label">{ownerOnly ? "Chủ sở hữu" : "Dùng lại nguồn đã ghi"}</legend>
          {choices.map((source) => (
            <label key={`${source.type}:${source.label}:${source.ownerName}`} className="crf-choice">
              <input
                type="radio"
                name={name}
                checked={!typing && !!draft.used && same(source, draft.used, ownerOnly)}
                onChange={() => {
                  setProblem("")
                  onDraft({ ...draft, typing: false, used: source })
                }}
              />
              <span className="min-w-0">
                <span className="type-label block break-words">{ownerOnly ? source.ownerName : source.label}</span>
                {!ownerOnly && <span className="type-meta block break-words">{source.ownerName}</span>}
              </span>
            </label>
          ))}
          <label className="crf-choice">
            <input
              type="radio"
              name={name}
              checked={typing}
              onChange={() => {
                setProblem("")
                onDraft({ ...draft, typing: true })
              }}
            />
            <span className="type-label">{ownerOnly ? "Chủ sở hữu khác" : "Nguồn khác"}</span>
          </label>
        </fieldset>
      )}
      {typing && (
        <fieldset disabled={save.isPending} className="crf-fields">
          <div className="grid gap-1.5">
            <label className="grid gap-1.5">
              <span className="type-label">Chủ sở hữu</span>
              <OwnerNameInput
                value={draft.typed.ownerName}
                placeholder="Garena, BOOM Esports…"
                onValueChange={(ownerName) => typed({ ownerName })}
              />
            </label>
            <OwnerNameHints
              value={draft.typed.ownerName}
              showQuickPicks={!choices.length}
              onPick={(ownerName) => typed({ ownerName })}
            />
          </div>
          {!ownerOnly && (
            <>
              <label className="grid gap-1.5">
                <span className="type-label">Lấy từ</span>
                <Input
                  value={draft.typed.label}
                  maxLength={200}
                  placeholder="Trang chủ game, Liquipedia…"
                  onChange={(event) => typed({ label: event.target.value })}
                />
              </label>
              <label className="grid gap-1.5">
                <span className="type-label">Liên kết (nếu có)</span>
                <Input
                  type="url"
                  value={draft.typed.url}
                  maxLength={2048}
                  placeholder="https://"
                  onChange={(event) => typed({ url: event.target.value })}
                />
              </label>
              <label className="grid gap-1.5">
                <span className="type-label">Loại nguồn</span>
                <NativeSelect value={draft.typed.type} onChange={(event) => typed({ type: event.target.value })}>
                  <option value="OFFICIAL">Kênh chính thức</option>
                  <option value="GAME_CLIENT">Lấy từ trong game</option>
                  <option value="COMMUNITY">Cộng đồng</option>
                  <option value="OTHER">Khác</option>
                </NativeSelect>
              </label>
            </>
          )}
        </fieldset>
      )}
      {kept > 0 && !ownerOnly && (
        <p className="type-meta">{formatNumber(kept)} ảnh đã ghi nơi lấy thì giữ nguyên, chỉ thêm chủ sở hữu.</p>
      )}
      {failed && (
        <p role="alert" className="type-body text-destructive">
          {failed}
        </p>
      )}
      <div className="crf-foot">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Đang ghi…" : action} <Kbd className="crf-key">Enter</Kbd>
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" disabled={save.isPending} onClick={onCancel}>
            {cancelLabel}
          </Button>
        )}
      </div>
    </form>
  )
}
