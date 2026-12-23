import { backendRequest } from "@/app/auth/session"
import { patchWatchApi, type PatchNotePost } from "@/features/patch-watch/patch-watch-api"
import type { PatchNotePostState } from "@/features/patch-watch/patch-watch-model"
import {
  MAX_PATCH_SOURCES,
  sourceFromPost,
  sourcesToSave,
} from "@/features/publishing/model/patch-changes/patch-source-model"
import { createPublishingApi } from "@/lib/api/publishing-api"
import { writeEach } from "@/components/work-queue/write-each"

const publishing = createPublishingApi(backendRequest)

type PostsApi = {
  watch: Pick<typeof patchWatchApi, "changeState">
  patches: Pick<typeof publishing, "patchSources" | "savePatchSources">
}
const live: PostsApi = { watch: patchWatchApi, patches: publishing }

/** Moves posts out of the inbox; taking it back returns them to it. */
export const movePosts = (posts: readonly PatchNotePost[], state: PatchNotePostState, { watch }: PostsApi = live) =>
  writeEach(posts, async (post) => {
    const moved = await watch.changeState(post, state)
    return () => watch.changeState(moved, "NEW")
  })

/** Adds the posts to the sources of a patch, which every change of the patch cites, and marks them handled. */
export async function recordPosts(variantId: string, posts: readonly PatchNotePost[], api: PostsApi = live) {
  const before = await api.patches.patchSources(variantId)
  const added = posts.filter((post) => !before.some((source) => source.url === post.url)).map(sourceFromPost)
  if (before.length + added.length > MAX_PATCH_SOURCES)
    throw new Error(`Patch chỉ giữ ${MAX_PATCH_SOURCES} nguồn, đã có ${before.length}. Bỏ bớt nguồn cũ trước.`)
  if (added.length) await api.patches.savePatchSources(variantId, sourcesToSave([...before, ...added]))

  const moved = await movePosts(posts, "DONE", api)
  return {
    ...moved,
    undo: async () => {
      if (added.length) {
        // Read again, so a source somebody added since then stays.
        const now = await api.patches.patchSources(variantId)
        const kept = now.filter((source) => !added.some((own) => own.url === source.url))
        await api.patches.savePatchSources(variantId, sourcesToSave(kept))
      }
      await moved.undo?.()
    },
  }
}
