import type { QueryClient } from "@tanstack/react-query"
import type { LibraryStatus } from "@aov/ui/lib/video-library"
import { writeEach, type Written } from "@/components/work-queue/write-each"
import { changeListedRow, listedRow } from "@/lib/api/listed-rows"
import { channelVideoApi, channelVideoKeys, type ChannelVideo, type ChannelVideoEdit } from "./channel-videos-api"

/** The most videos the server changes in one request. */
const MAX_AT_ONCE = 200

/** What an editor corrects on a video: its category, its heroes and a wrong match, or all handed back to the service. */
export type ChannelVideoTags = Pick<ChannelVideoEdit, "category" | "heroIds" | "automatic" | "unlinked">
/** The tags each video gets, which may depend on it, such as the heroes its title suggests. */
export type TagEach = (video: ChannelVideo) => ChannelVideoTags

/** The tags a video had: those an editor chose are written again, the others are read from the title again. */
const tagsOf = (video: ChannelVideo): ChannelVideoTags => ({
  automatic: !video.categoryByEditor || !video.heroesByEditor || !video.matchByEditor,
  ...(video.categoryByEditor && { category: video.category }),
  ...(video.heroesByEditor && { heroIds: video.heroIds }),
  ...(video.matchByEditor && { unlinked: true }),
})

/** What an editor does with the videos of the official channels from a list; each step can take itself back. */
export function channelVideoSteps(
  client: QueryClient,
  api: Pick<typeof channelVideoApi, "update" | "bulk"> = channelVideoApi,
) {
  const change = (id: string, edit: (video: ChannelVideo) => ChannelVideo) =>
    changeListedRow(client, channelVideoKeys.lists, id, edit)
  const save = (video: ChannelVideo, tags: ChannelVideoTags) =>
    api.update(listedRow(client, channelVideoKeys.lists, video), tags)
  const setAll = async (videos: readonly ChannelVideo[], status: LibraryStatus) => {
    for (let at = 0; at < videos.length; at += MAX_AT_ONCE)
      await api.bulk(
        videos.slice(at, at + MAX_AT_ONCE).map((video) => video.id),
        { status },
      )
  }

  return {
    /** Shows or hides videos; taking it back returns each to where it was. */
    setStatus: async (videos: readonly ChannelVideo[], status: LibraryStatus): Promise<Written> => {
      await setAll(videos, status)
      return {
        undo: async () => {
          for (const before of new Set(videos.map((video) => video.status)))
            await setAll(
              videos.filter((video) => video.status === before),
              before,
            )
        },
      }
    },

    /** Shows the tags at once, before they are saved. */
    showTags: (videos: readonly ChannelVideo[], tags: TagEach) => {
      for (const video of videos) {
        const { category = video.category, heroIds = video.heroIds, unlinked } = tags(video)
        const playerMatch = unlinked ? null : video.playerMatch
        change(video.id, (row) => ({ ...row, category, heroIds, playerMatch }))
      }
    },
    setTags: (videos: readonly ChannelVideo[], tags: TagEach) =>
      writeEach(videos, async (video) => {
        const edit = tags(video)
        const saved = await save(video, edit)
        // The row on screen may already show the next choice; only what the choice does not say is news.
        change(video.id, (row) =>
          edit.automatic
            ? saved
            : {
                ...row,
                version: saved.version,
                categoryByEditor: saved.categoryByEditor,
                heroesByEditor: saved.heroesByEditor,
                matchByEditor: saved.matchByEditor,
              },
        )
        return async () => {
          const before = await save(video, tagsOf(video))
          change(video.id, () => before)
        }
      }),
  }
}
