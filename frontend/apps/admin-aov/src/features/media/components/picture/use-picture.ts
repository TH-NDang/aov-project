import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import type { MediaSourceInput } from "@aov/ui/lib/media-credit"
import { playerName } from "@aov/ui/lib/player-name"
import { backendRequest, communityRequest } from "@/app/auth/session"
import { useRecords, useTournamentAccess } from "@/features/esports/data/use-esports-data"
import type { Asset } from "@/lib/hero-types"
import { mediaKeys } from "../../api/media-cache"
import type { MediaUsageReport } from "../../model/media-usage"

interface PictureVersion {
  id: string
  versionNo: number
  state: string
  width: number
  height: number
  sizeBytes: number
  url: string
  current: boolean
  createdAt: string
}

export interface PictureSource extends MediaSourceInput {
  id: string
  versionId: string | null
  referenceVersion: number
  /** Recorded without evidence of where the image came from; Admin words it instead of its label. */
  unverified?: boolean
}

export interface Picture extends Asset {
  createdAt: string
  updatedAt: string
  versions: PictureVersion[]
  provenance: PictureSource[]
}

export const usePicture = (assetId: string) =>
  useQuery({
    queryKey: mediaKeys.assetView(assetId, "managed"),
    queryFn: ({ signal }) => backendRequest<Picture>(`/admin/media/assets/${assetId}`, { signal }),
  })

export const usePictureUses = (assetId: string) =>
  useQuery({
    queryKey: mediaKeys.managedUsages(assetId),
    queryFn: ({ signal }) => backendRequest<MediaUsageReport>(`/admin/media/assets/${assetId}/usages`, { signal }),
  })

/**
 * Teams, players and tournaments point at wiki images by URL, which carries the asset id. The scan takes seconds, so it
 * is left out where the list already `knows` that nothing there names the image.
 */
export function useTournamentUses(assetId: string, known?: number | null) {
  const access = useTournamentAccess()
  const enabled = access.canRead && known !== 0
  const teams = useRecords("teams", enabled)
  const players = useRecords("players", enabled)
  const tournaments = useRecords("tournaments", enabled)
  const uses = useMemo(() => {
    const named = (url?: string) => !!url && url.includes(assetId)
    return [
      ...(teams.data ?? [])
        .filter((entry) => named(entry.content.logoUrl))
        .map((entry) => ({ id: entry.id, label: `Logo đội ${entry.content.name}`, to: "/tournaments/registry" })),
      ...(players.data ?? [])
        .filter((entry) => named(entry.content.photoUrl))
        .map((entry) => ({
          id: entry.id,
          label: `Ảnh tuyển thủ ${playerName(entry.content.nickname)}`,
          to: "/tournaments/registry?tab=players",
        })),
      ...(tournaments.data ?? [])
        .filter((entry) => named(entry.content.logoUrl))
        .map((entry) => ({ id: entry.id, label: `Logo giải ${entry.content.name}`, to: `/tournaments/${entry.id}` })),
    ]
  }, [assetId, teams.data, players.data, tournaments.data])
  // Plans, pages and posts name images too, without a row of their own here.
  const references = useQuery({
    queryKey: mediaKeys.competitionUsage(assetId),
    enabled,
    retry: false,
    queryFn: ({ signal }) =>
      communityRequest<{ references: number }>(`/admin/media-assets/${assetId}/usage`, { signal }),
  })
  return {
    uses,
    others: Math.max(0, (references.data?.references ?? 0) - uses.length),
    checked: access.canRead && !references.isError,
    checking: enabled && (teams.isPending || players.isPending || tournaments.isPending || references.isPending),
  }
}
