import type { InfiniteData, QueryClient } from "@tanstack/react-query"
import type { FeedPost, PageSlice } from "@aov/community-contracts"
import { writeEach, type Written } from "@/components/work-queue/write-each"
import { postDeskApi, postDeskKeys } from "../api/post-desk-api"

type Subjects = (item: FeedPost) => readonly string[]

/** What the staff do with posts from a list; each step can take itself back. */
export function postSteps(client: QueryClient, api: Pick<typeof postDeskApi, "subjects" | "visibility"> = postDeskApi) {
  /** Puts a post into every list read so far, without reading them again; what a list adds to its posts stays. */
  const show = (next: FeedPost) =>
    client.setQueriesData<InfiniteData<PageSlice<FeedPost>>>({ queryKey: postDeskKeys.lists }, (data) =>
      data
        ? {
            ...data,
            pages: data.pages.map((slice) => ({
              ...slice,
              items: slice.items.map((item) => (item.post.id === next.post.id ? { ...item, ...next } : item)),
            })),
          }
        : data,
    )

  const counted = (written: Written) => {
    void client.invalidateQueries({ queryKey: postDeskKeys.allCounts })
    return written
  }

  return {
    /** Shows what posts are about at once, before it is saved. */
    showSubjects: (items: readonly FeedPost[], subjects: Subjects) => {
      for (const item of items) show({ ...item, post: { ...item.post, subjects: [...subjects(item)] } })
    },
    /** Says what posts are about. Taken back, a post that was about nothing waits for a subject again. */
    setSubjects: (items: readonly FeedPost[], subjects: Subjects) =>
      writeEach(items, async (item) => {
        const { id, subjects: before = [] } = item.post
        await api.subjects(id, subjects(item))
        return async () => show(await api.subjects(id, before, before.length > 0))
      }).then(counted),
    setHidden: (items: readonly FeedPost[], hidden: boolean) =>
      writeEach(items, async ({ post: { id } }) => {
        show(await api.visibility(id, hidden))
        return async () => show(await api.visibility(id, !hidden))
      }).then(counted),
  }
}
