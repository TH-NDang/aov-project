import type { QueryClient } from "@tanstack/react-query"
import { writeEach, type Written } from "@/components/work-queue/write-each"
import { changeListedRow, listedRow } from "@/lib/api/listed-rows"
import { videoApi, videoKeys } from "./video-api"
import { saveBody, type AdminVideo, type SaveVideo, type VideoPurpose, type VideoStatus } from "./video-model"

/** What an editor does with the Wiki's videos from a list; each step but a removal can take itself back. */
export function videoSteps(client: QueryClient, api: Pick<typeof videoApi, "update" | "remove"> = videoApi) {
  const latest = (video: AdminVideo) => listedRow(client, videoKeys.lists, video)
  const change = (id: string, edit: (video: AdminVideo) => AdminVideo) =>
    changeListedRow(client, videoKeys.lists, id, edit)
  const save = (video: AdminVideo, changes: Partial<SaveVideo>) =>
    api.update(video.id, saveBody(latest(video), changes))

  return {
    /** Puts videos up or aside; taking it back returns each to where it was. */
    setStatus: (videos: readonly AdminVideo[], status: VideoStatus) =>
      writeEach(videos, async (video) => {
        const saved = await save(video, { status })
        change(video.id, () => saved)
        return () => save(video, { status: video.status })
      }),

    /** Shows another purpose at once, before it is saved. */
    showPurpose: (videos: readonly AdminVideo[], purpose: VideoPurpose) => {
      for (const { id } of videos) change(id, (row) => ({ ...row, purpose }))
    },
    setPurpose: (videos: readonly AdminVideo[], purpose: VideoPurpose) =>
      writeEach(videos, async (video) => {
        const { version } = await save(video, { purpose })
        // The row on screen may already show the next choice; only the version it is written on is news.
        change(video.id, (row) => ({ ...row, version }))
        return async () => {
          const saved = await save(video, { purpose: video.purpose })
          change(video.id, () => saved)
        }
      }),

    remove: async (video: AdminVideo): Promise<Written> => {
      await api.remove(latest(video))
      return {}
    },
  }
}
