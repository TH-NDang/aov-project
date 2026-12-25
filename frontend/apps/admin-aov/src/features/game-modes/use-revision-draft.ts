import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { confirmDiscard } from "@/components/confirm-dialog"
import { leavingPage, useLeaveGuard } from "@/hooks/use-leave-guard"
import { useUnloadWarning } from "@/hooks/use-unload-warning"
import type { Revision, RevisionCalls, Versioned } from "./game-mode-api"

/** What is typed over a version and not saved yet, with the version it was typed over. */
interface Edit<C> {
  content: C
  over: Revision
}

/**
 * What a mode, its guide or its map changes before readers see it. Typing keeps the edit here; saving it opens a draft
 * when none is open, so nobody has to ask for one first, and publishing saves what is typed on its way.
 */
export function useRevisionDraft<C, V extends Versioned<C>>({
  name,
  current,
  calls,
  tidy = (content) => content,
  onSaved,
}: {
  /** What is being edited, for the question asked before it is left. */
  name: string
  current: V
  calls: RevisionCalls<C, V>
  /** What is sent for what was typed, such as a list put in order. */
  tidy?: (content: C) => C
  /** Every version the server answers with, one step after another. */
  onSaved: (next: V) => void
}) {
  const [edit, setEdit] = useState<Edit<C> | null>(null)
  const [note, setNote] = useState("")
  const why = note.trim() || undefined

  const save = useMutation({
    meta: { silent: true },
    mutationFn: async ({ publish }: { publish: boolean }) => {
      let now = current
      if (edit) {
        if (edit.over.id !== now.revision.id || edit.over.version !== now.revision.version)
          throw new Error("Bản này vừa được sửa ở nơi khác. Bỏ phần chưa lưu để xem bản mới.")
        if (now.revision.state !== "DRAFT") {
          now = await calls.createDraft(why)
          onSaved(now)
          setEdit({ content: edit.content, over: now.revision })
        }
        now = await calls.update(now.revision.id, now.revision.version, tidy(edit.content), why)
        onSaved(now)
        setEdit(null)
      }
      if (!publish) return
      // What is missing is listed beside the button.
      if (now.missingFields.length) throw new Error("Đã lưu nháp. Bổ sung phần còn thiếu rồi xuất bản.")
      onSaved(await calls.publish(now.revision.id, now.revision.version, why))
    },
    onSuccess: () => setNote(""),
  })
  const discard = useMutation({
    mutationFn: () => calls.discard(current.revision.id, current.revision.version),
    onSuccess: onSaved,
  })
  const busy = save.isPending || discard.isPending

  useLeaveGuard(leavingPage(!!edit || busy), () =>
    confirmDiscard({
      title: `Rời ${name}?`,
      description: "Có thay đổi chưa lưu.",
      confirmLabel: "Bỏ thay đổi",
    }),
  )
  useUnloadWarning(!!edit || busy)

  const edited = (next: (now: C) => C) =>
    setEdit((now) => {
      const content = next(now?.content ?? current.content)
      return JSON.stringify(content) === JSON.stringify(current.content)
        ? null
        : { content, over: now?.over ?? current.revision }
    })

  return {
    content: edit?.content ?? current.content,
    change: (content: C) => edited(() => content),
    /** Changes only the fields given, so what was typed while a picture was on its way stays. */
    patch: (fields: Partial<C>) => edited((now) => ({ ...now, ...fields })),
    drop: () => {
      save.reset()
      setEdit(null)
    },
    unsaved: !!edit,
    note,
    setNote,
    busy,
    save,
    discard,
  }
}
export type RevisionDraft<C> = ReturnType<typeof useRevisionDraft<C, Versioned<C>>>
