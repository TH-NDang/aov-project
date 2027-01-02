import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { MemberCollection } from "@aov/community-contracts"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { refreshCollections } from "../../../lib/community-keys"
import { CollectionSheet } from "./collection-sheet"
import "./collection-form.css"

/** The longest name and description the service keeps. */
export const MAX_TITLE = 80
const MAX_DESCRIPTION = 500

/** Starts a collection, or changes what `collection` is called, says and who sees it. */
export function CollectionFormSheet({
  collection,
  open,
  onClose,
  onSaved,
}: {
  collection?: MemberCollection
  open: boolean
  onClose: () => void
  onSaved?: (saved: MemberCollection) => void
}) {
  const { text } = useStreamLocale()
  return (
    <CollectionSheet
      open={open}
      onClose={onClose}
      title={collection ? text("Sửa bộ sưu tập", "Edit the collection") : text("Bộ sưu tập mới", "New collection")}
    >
      <CollectionForm
        collection={collection}
        onSaved={(saved) => {
          onClose()
          onSaved?.(saved)
        }}
      />
    </CollectionSheet>
  )
}

function CollectionForm({
  collection,
  onSaved,
}: {
  collection?: MemberCollection
  onSaved: (saved: MemberCollection) => void
}) {
  const { text } = useStreamLocale()
  const client = useQueryClient()
  const [title, setTitle] = useState(collection?.title ?? "")
  const [description, setDescription] = useState(collection?.description ?? "")
  const [open, setOpen] = useState(collection ? collection.status === "PUBLIC" : true)
  const down = collection?.status === "HIDDEN"
  const save = useMutation({
    mutationFn: () => {
      const body = { title: title.trim(), description: description.trim() || null, open }
      return collection
        ? communityApi.changeCollection(collection.id, { ...body, version: collection.version })
        : communityApi.createCollection(body)
    },
    onSuccess: async (saved) => {
      onSaved(saved)
      await refreshCollections(client)
    },
  })
  return (
    <form
      className="cl-form"
      onSubmit={(event) => {
        event.preventDefault()
        if (title.trim()) save.mutate()
      }}
    >
      <label>
        {text("Tên", "Name")}
        <input
          required
          autoFocus
          maxLength={MAX_TITLE}
          value={title}
          placeholder={text("Giao tranh hay của tôi", "My best teamfights")}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <label>
        {text("Mô tả (không bắt buộc)", "Description (optional)")}
        <textarea
          rows={3}
          maxLength={MAX_DESCRIPTION}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>
      {down ? (
        <p className="cl-form-note">
          {text(
            "Bộ sưu tập này đã bị gỡ sau báo cáo, nên chỉ mình bạn xem được.",
            "This collection was taken down after a report, so only you can see it.",
          )}
        </p>
      ) : (
        <fieldset className="cl-who">
          <legend>{text("Ai xem được", "Who can see it")}</legend>
          <button type="button" aria-pressed={open} onClick={() => setOpen(true)}>
            <StreamIcon name="globe" size={18} />
            {text("Mọi người", "Everyone")}
          </button>
          <button type="button" aria-pressed={!open} onClick={() => setOpen(false)}>
            <StreamIcon name="lock" size={18} />
            {text("Chỉ mình tôi", "Only me")}
          </button>
        </fieldset>
      )}
      {save.isError && (
        <p className="cp-error" role="alert">
          {save.error.message}
        </p>
      )}
      <button className="cp-button cp-primary cl-form-send" disabled={save.isPending || !title.trim()}>
        {collection ? text("Lưu", "Save") : text("Tạo bộ sưu tập", "Create collection")}
      </button>
    </form>
  )
}
