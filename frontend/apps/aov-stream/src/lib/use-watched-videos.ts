import { useSyncExternalStore } from "react"
import { watchedVideos } from "./watched-videos"

/** The videos watched in this browser, and how far. */
export const useWatchedVideos = () =>
  useSyncExternalStore(watchedVideos.subscribe, watchedVideos.all, watchedVideos.all)
