import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Button } from "@aov/ui/components/button"
import { Textarea } from "@aov/ui/components/textarea"
import { backendRequest } from "@/app/auth/session"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { errorMessage, isApiError } from "@/lib/api/errors"
import { publishingKeys } from "@/lib/api/publishing-api"

type Note = { body: string; version: number }
const path = (variantId: string, locale: string) =>
  `/admin/patch-variants/${variantId}/notes/${encodeURIComponent(locale)}`

export const noteLines = (body = "") =>
  body
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)

export function useAdditionalNotes(variantId: string, locale: string) {
  return useQuery({
    queryKey: publishingKeys.additionalNotes(variantId, locale),
    queryFn: ({ signal }) => backendRequest<Note>(path(variantId, locale), { signal }),
    staleTime: 60000,
  })
}

/** The notes of a patch that change nobody's gameplay, one a line, as readers see them. */
export function PatchAdditionalNotes({ variantId, locale }: { variantId: string; locale: string }) {
  const query = useAdditionalNotes(variantId, locale)
  if (query.isPending) return <LoadingState />
  if (query.isLoadingError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />
  const lines = noteLines(query.data?.body)
  if (!lines.length) return <EmptyState>Patch này không có ghi chú khác.</EmptyState>
  return (
    <ul className="type-body list-disc space-y-1.5 pl-5">
      {lines.map((line, index) => (
        <li key={index} className="break-words">
          {line}
        </li>
      ))}
    </ul>
  )
}

export function PatchAdditionalEditor({ variantId, locale }: { variantId: string; locale: string }) {
  const query = useAdditionalNotes(variantId, locale)
  const cache = useQueryClient()
  const [draft, setDraft] = useState<Note | null>(null)
  const mutation = useMutation({
    mutationFn: (note: Note) =>
      backendRequest<Note>(path(variantId, locale), {
        method: "PUT",
        body: JSON.stringify({ body: note.body, expectedVersion: note.version }),
      }),
    onSuccess: (saved) => {
      cache.setQueryData(publishingKeys.additionalNotes(variantId, locale), saved)
      void cache.invalidateQueries({ queryKey: publishingKeys.overview })
      setDraft(null)
    },
    meta: { silent: true, successMessage: "Đã lưu ghi chú." },
  })
  if (query.isPending) return <LoadingState />
  if (query.isLoadingError || !query.data)
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />
  const value = draft ?? query.data
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (draft) mutation.mutate(draft)
      }}
    >
      <label className="grid gap-1.5">
        <span className="type-label">Mỗi dòng một ghi chú</span>
        <Textarea
          rows={7}
          maxLength={20000}
          value={value.body}
          disabled={mutation.isPending}
          onChange={(e) => setDraft({ ...value, body: e.target.value })}
        />
      </label>
      {mutation.isError && (
        <div role="alert" className="space-y-1 type-body">
          <p>
            {isApiError(mutation.error, "PATCH_CONFLICT")
              ? "Ghi chú đã được chỉnh sửa ở nơi khác. Bản bạn đang nhập vẫn còn ở phía trên."
              : errorMessage(mutation.error)}
          </p>
          <Button
            variant="outline"
            type="button"
            size="sm"
            onClick={async () => {
              const latest = await query.refetch()
              if (latest.isSuccess) {
                setDraft(null)
                mutation.reset()
              }
            }}
          >
            Bỏ chỉnh sửa và tải bản mới
          </Button>
        </div>
      )}
      <Button disabled={!draft || draft.body.trim() === query.data.body || mutation.isPending}>
        {mutation.isPending ? "Đang lưu…" : "Lưu ghi chú"}
      </Button>
    </form>
  )
}
