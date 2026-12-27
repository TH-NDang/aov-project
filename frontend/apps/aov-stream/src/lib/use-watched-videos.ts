import { useSyncExternalStore } from "react"
import { watchedVideos } from "./watched-videos"

/** The videos the reader watched, and how far. */
export const useWatchedVideos = () =>
  useSyncExternalStore(watchedVideos.subscribe, watchedVideos.all, watchedVideos.all)
