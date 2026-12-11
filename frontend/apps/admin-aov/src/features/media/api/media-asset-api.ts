import type { Request } from "@/lib/api/publishing-api"
import type { MediaSourceInput } from "@aov/ui/lib/media-credit"
import type { FocalPoint } from "@aov/ui/lib/focal-point"
import type { CutFrame } from "../model/portrait-cut"

export interface ManagedVersion {
  id: string
  versionNo: number
  url: string
  width: number
  height: number
  current: boolean
  focalPoint?: FocalPoint | null
}
export interface ManagedSource extends MediaSourceInput {
  versionId: string | null
  unverified?: boolean
}
/** One picture with all its versions, as Admin manages it. */
export interface ManagedAsset {
  id: string
  version: number
  currentVersionId: string | null
  versions: ManagedVersion[]
  provenance: ManagedSource[]
}

/** What laid over the cut: the dark fade of the game's portraits, or nothing. */
export type CutFinish = "NONE" | "PORTRAIT_FADE"
export interface PictureCutInput {
  expectedVersion: number
  fromAssetId: string
  fromVersionId: string
  frame: CutFrame
  width: number
  height: number
  finish: CutFinish
  source: MediaSourceInput | null
}

export function createMediaAssetApi(request: Request) {
  return {
    managed: (assetId: string) => request<ManagedAsset>(`/admin/media/assets/${assetId}`),
    /** The server cuts the frame, stores it as a new version of `assetId` and serves it at once. */
    cut: (assetId: string, input: PictureCutInput) =>
      request<ManagedAsset>(`/admin/media/assets/${assetId}/cuts`, { method: "POST", body: JSON.stringify(input) }),
    /** Serves an earlier version again, e.g. to undo a cut. */
    activate: (asset: Pick<ManagedAsset, "id" | "version">, versionId: string) =>
      request<ManagedAsset>(`/admin/media/assets/${asset.id}/versions/${versionId}/activate`, {
        method: "POST",
        body: JSON.stringify({ expectedVersion: asset.version }),
      }),
  }
}
