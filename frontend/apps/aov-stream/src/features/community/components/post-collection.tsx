import { useQuery } from "@tanstack/react-query"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { communityApi } from "../../../lib/community-api"
import { communityKeys } from "../../../lib/community-keys"
import { useCommunitySession } from "../../../lib/stream-auth"
import { COLLECTION_ITEMS } from "../model/collection-model"
import "./post-collection.css"

/**
 * The collection a new post goes into once it is out (ADR-107), or none. Shown only to those who have one with room;
 * the first is started on the member's page or from the menu of a post.
 */
export function PostCollection({ value, onChange }: { value: string; onChange: (collectionId: string) => void }) {
  const { text } = useStreamLocale()
  const { revision } = useCommunitySession()
  const choices = useQuery({
    queryKey: communityKeys.collectionChoices(revision),
    queryFn: () => communityApi.collectionChoices(),
  })
  const open = choices.data?.items.filter(({ items }) => items < COLLECTION_ITEMS)
  if (!open?.length) return null
  return (
    <label className="pw-collection" data-chosen={!!value || undefined}>
      <StreamIcon name="layers" size={16} />
      <span className="sr-only">{text("Cho vào bộ sưu tập", "Put into a collection")}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{text("Cho vào bộ sưu tập", "Put into a collection")}</option>
        {open.map(({ id, title }) => (
          <option key={id} value={id}>
            {title}
          </option>
        ))}
      </select>
      <StreamIcon name="chevronDown" size={14} />
    </label>
  )
}
