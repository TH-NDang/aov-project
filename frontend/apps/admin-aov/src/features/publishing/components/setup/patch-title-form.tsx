import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { backendRequest } from "@/app/auth/session"
import { errorMessage } from "@/lib/api/errors"
import { publishingKeys } from "@/lib/api/publishing-api"
import type { Variant } from "../../api/publication-overview"

/** The overview shows the Vietnamese title, so that is the one renamed here. */
const TITLE_LOCALE = "vi-VN"

/** The name readers see in the Wiki's update list. The code stays fixed because links and imports use it. */
export function PatchTitleForm({ variant, onDone }: { variant: Variant; onDone: () => void }) {
  const cache = useQueryClient()
  const [title, setTitle] = useState(variant.patchTitle ?? "")
  const save = useMutation({
    mutationFn: (next: string) =>
      backendRequest(`/admin/patches/${variant.patchId}/title`, {
        method: "PUT",
        body: JSON.stringify({ locale: TITLE_LOCALE, title: next }),
      }),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: publishingKeys.overview })
      onDone()
    },
    meta: { silent: true, successMessage: "Đã đổi tên patch." },
  })
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        const next = title.trim()
        if (next === variant.patchTitle?.trim()) onDone()
        else save.mutate(next)
      }}
    >
      <label className="grid gap-1.5">
        <span className="type-label">Tên patch trên Wiki</span>
        <Input
          value={title}
          maxLength={200}
          required
          autoFocus
          disabled={save.isPending}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <p className="type-meta">Mã {variant.patchCode} giữ nguyên. Ngày phát hành đã hiện cạnh tên.</p>
      {save.isError && (
        <p role="alert" className="type-body text-destructive">
          {errorMessage(save.error)}
        </p>
      )}
      <Button type="submit" className="justify-self-start" disabled={save.isPending || !title.trim()}>
        {save.isPending ? "Đang lưu…" : "Lưu tên"}
      </Button>
    </form>
  )
}
