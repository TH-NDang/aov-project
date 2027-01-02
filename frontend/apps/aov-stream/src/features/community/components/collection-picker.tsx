import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { CollectionChoice, CommunityPost } from "@aov/community-contracts"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys, refreshCollections } from "../../../lib/community-keys"
import { useCommunitySession } from "../../../lib/stream-auth"
import { MAX_TITLE } from "./collection-form"
import { CollectionSheet } from "./collection-sheet"
import { CollectionTick } from "./collection-tick"
import "./collection-picker.css"

/** Which of the reader's collections hold one of their posts: each is ticked or not, and a new one starts with it. */
export function CollectionPicker({ post, open, onClose }: { post: CommunityPost; open: boolean; onClose: () => void }) {
  const { text } = useStreamLocale()
  return (
    <CollectionSheet open={open} onClose={onClose} title={text("Thêm vào bộ sưu tập", "Add to a collection")}>
      <Choices postId={post.id} />
    </CollectionSheet>
  )
}

function Choices({ postId }: { postId: string }) {
  const { text, languageTag } = useStreamLocale()
  const client = useQueryClient()
  const { revision } = useCommunitySession()
  const [title, setTitle] = useState("")
  const choices = useQuery({
    queryKey: communityKeys.collectionChoices(revision, postId),
    queryFn: () => communityApi.collectionChoices(postId),
  })
  const change = useMutation({
    mutationFn: ({ id, holds }: CollectionChoice): Promise<unknown> =>
      holds ? communityApi.removePostFromCollection(id, postId) : communityApi.addToCollection(id, { postId }),
    onSuccess: () => refreshCollections(client),
  })
  const start = useMutation({
    mutationFn: async () => {
      const { id } = await communityApi.createCollection({ title: title.trim(), description: null, open: true })
      await communityApi.addToCollection(id, { postId })
    },
    onSuccess: () => setTitle(""),
    onSettled: () => refreshCollections(client),
  })
  const failed = choices.error ?? change.error ?? start.error
  return (
    <div className="cl-pick">
      {choices.isPending && <div className="hub-skeleton cl-pick-skeleton" role="status" />}
      {!!choices.data?.items.length && (
        <ul>
          {choices.data.items.map((choice) => (
            <li key={choice.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={choice.holds}
                disabled={change.isPending && change.variables.id === choice.id}
                onClick={() => change.mutate(choice)}
              >
                <StreamIcon name={choice.status === "PUBLIC" ? "layers" : "lock"} size={18} />
                <strong>{choice.title}</strong>
                <span>{choice.items.toLocaleString(languageTag)}</span>
                <CollectionTick on={choice.holds} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (title.trim()) start.mutate()
        }}
      >
        <input
          aria-label={text("Tên bộ sưu tập mới", "Name of a new collection")}
          maxLength={MAX_TITLE}
          value={title}
          placeholder={text("Bộ sưu tập mới", "New collection")}
          onChange={(event) => setTitle(event.target.value)}
        />
        <button className="cp-button cp-primary cl-pick-create" disabled={start.isPending || !title.trim()}>
          {text("Tạo", "Create")}
        </button>
      </form>
      {failed && (
        <p className="cp-error" role="alert">
          {failed.message}
        </p>
      )}
    </div>
  )
}
