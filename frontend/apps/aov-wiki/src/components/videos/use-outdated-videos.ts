import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import type { LibraryVideo } from "@aov/ui/lib/video-library"
import { useWikiContext } from "../../context/wiki-context"
import { heroHistoryQuery } from "../../lib/hero-api"
import { lastEffectTurn, lastTurn } from "../../lib/hero-turn"
import { patchDay } from "../../lib/history-days"
import { heroChangesQuery } from "../../lib/updates-api"
import {
  isOutdatedLibraryVideo,
  isOutdatedSkinVideo,
  isOutdatedWikiVideo,
  outdatedEffectReason,
  outdatedReason,
} from "./outdated-videos"
import type { PublicVideo } from "./video-model"

/**
 * Tells which videos of a hero are from before its abilities last changed, as of the version being read.
 * `library`, `wiki` and `skin` (the videos of its skins) answer with the reason, or null for a video that still
 * holds. Without a hero none is old; a record that fails to load marks none.
 */
export function useOutdatedVideos(heroId: string | null) {
  const scope = useWikiContext()
  const { locale, region, shownPatch } = scope
  const changes = useQuery({ ...heroChangesQuery(scope, heroId ?? ""), enabled: !!heroId })
  const history = useQuery({ ...heroHistoryQuery(heroId ?? "", locale, region), enabled: !!heroId })
  const patches = scope.options?.patches
  const pending = !!heroId && (changes.isPending || history.isPending || scope.optionsPending)
  return useMemo(() => {
    const dayOf = (id: string | null) => {
      const patch = patches?.find((item) => item.id === id)
      return patchDay(patch, patch?.code)
    }
    const until = shownPatch && !shownPatch.isCurrent && !shownPatch.onTest ? dayOf(shownPatch.id) : null
    const rows = changes.data ?? []
    const marks = history.data?.items ?? []
    const turn = lastTurn(rows, marks, patches ?? [], until)
    const reason = turn && outdatedReason(turn, locale)
    return {
      pending,
      reason,
      library: (video: LibraryVideo) => (isOutdatedLibraryVideo(video, turn) ? reason : null),
      wiki: (video: PublicVideo) => (isOutdatedWikiVideo(video, turn, dayOf(video.patchVariantId)) ? reason : null),
      skin: (video: PublicVideo) => {
        const effects = lastEffectTurn(video.subjectKey ?? "", rows, marks, patches ?? [], until)
        return effects && isOutdatedSkinVideo(video, effects, dayOf(video.patchVariantId))
          ? outdatedEffectReason(effects, locale)
          : null
      },
    }
  }, [changes.data, history.data, patches, shownPatch, locale, pending])
}

export type OutdatedVideos = ReturnType<typeof useOutdatedVideos>
