import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Button } from "@aov/ui/components/button"
import { Textarea } from "@aov/ui/components/textarea"
import { useSession } from "@/app/auth/auth-gate"
import { backendRequest } from "@/app/auth/session"
import { errorMessage, isApiError } from "@/lib/api/errors"
import { publishingKeys } from "@/lib/api/publishing-api"

/** The developer's reason of a change set as the API reads it: the reader's locale, or another one it fell back to. */
export interface HeroChangeReasonValue {
  text: string
  locale: string
  version: number
}

const REASON_LENGTH = 4000

/**
 * The developer's reason copied from the official notes. It sits beside the recorded changes like the overall assessment,
 * so it stays editable once the changes are locked. Saving an empty box removes it: many heroes have no reason.
 */
export function HeroChangeReason({
  change,
  locale,
}: {
  change: { id: string; reason?: HeroChangeReasonValue | null }
  locale: string
}) {
  const canWrite = useSession().actor?.capabilities.includes("patch:write")
  const client = useQueryClient()
  // A reason read in another locale is shown for reference; this box writes the locale being edited.
  const own = change.reason?.locale === locale ? change.reason : null
  const [value, setValue] = useState(own?.text ?? "")
  const mutation = useMutation({
    meta: { silent: true },
    mutationFn: async (reason: string) => {
      await backendRequest(`/admin/hero-changes/${change.id}/reasons/${encodeURIComponent(locale)}`, {
        method: "PUT",
        body: JSON.stringify({ reason, expectedVersion: own?.version ?? 0 }),
      })
      await client.invalidateQueries({ queryKey: publishingKeys.allPatchChanges })
    },
    onError: (error) =>
      isApiError(error, "HERO_PATCH_CHANGE_CONFLICT") &&
      client.invalidateQueries({ queryKey: publishingKeys.allPatchChanges }),
  })
  const changed = value.trim() !== (own?.text ?? "")
  const tooLong = value.trim().length > REASON_LENGTH

  return (
    <section className="space-y-2 rounded-xl border bg-muted/15 p-4" aria-label="Lý do chỉnh sửa">
      <h3 className="text-sm font-semibold">Lý do chỉnh sửa</h3>
      <p className="text-xs leading-5 text-muted-foreground">
        Chép đúng lời nhà phát triển trong bài cập nhật chính thức. Để trống nếu bài không ghi lý do cho tướng này.
      </p>
      {change.reason && !own && (
        <p className="text-xs leading-5 text-muted-foreground">
          Đang có lý do bằng {change.reason.locale}:{" "}
          <span className="whitespace-pre-line" lang={change.reason.locale}>
            {change.reason.text}
          </span>
        </p>
      )}
      {canWrite ? (
        <>
          <Textarea
            rows={3}
            aria-label="Lý do chỉnh sửa"
            placeholder="Chưa có lý do"
            value={value}
            aria-invalid={tooLong}
            onChange={(event) => setValue(event.target.value)}
            disabled={mutation.isPending}
          />
          {tooLong && <p className="text-xs text-destructive">Lý do dài quá {REASON_LENGTH} ký tự.</p>}
          <Button
            size="sm"
            disabled={!changed || tooLong || mutation.isPending}
            onClick={() => mutation.mutate(value.trim())}
          >
            {value.trim() || !own ? "Lưu lý do" : "Xóa lý do"}
          </Button>
        </>
      ) : (
        own && (
          <blockquote className="text-sm leading-6 whitespace-pre-line" lang={own.locale}>
            {own.text}
          </blockquote>
        )
      )}
      {mutation.error && (
        <p role="alert" className="text-xs text-destructive">
          {isApiError(mutation.error, "HERO_PATCH_CHANGE_CONFLICT")
            ? "Lý do vừa được người khác lưu. Khung đã hiện bản mới; sửa lại nếu vẫn muốn đổi."
            : `Chưa lưu được lý do: ${errorMessage(mutation.error)}`}
        </p>
      )}
      {mutation.isSuccess && (
        <p role="status" className="text-xs text-primary">
          {mutation.variables ? "Đã lưu lý do." : "Đã xóa lý do."}
        </p>
      )}
    </section>
  )
}
