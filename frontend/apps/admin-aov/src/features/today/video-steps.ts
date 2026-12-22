import { videoApi } from "@/features/videos/video-api"
import { saveBody, type AdminVideo } from "@/features/videos/video-model"
import { writeEach } from "./write-each"

/** Puts videos up or aside; taking it back returns them to the ones waiting. */
export const setVideos = (
  videos: readonly AdminVideo[],
  status: "PUBLISHED" | "HIDDEN",
  api: Pick<typeof videoApi, "update"> = videoApi,
) =>
  writeEach(videos, async (video) => {
    const saved = await api.update(video.id, saveBody(video, { status }))
    return () => api.update(video.id, saveBody(saved, { status: "DRAFT" }))
  })
