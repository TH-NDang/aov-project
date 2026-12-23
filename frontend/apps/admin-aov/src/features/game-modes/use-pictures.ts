import { useState } from "react"
import type { AdminImage } from "./game-mode-api"

/** The pictures a version names, with the ones uploaded here before a saved version names them. */
export function usePictures(images?: Record<string, AdminImage>) {
  const [uploaded, setUploaded] = useState<Record<string, string>>({})
  return {
    pictureOf: (assetId?: string | null) => (assetId ? (uploaded[assetId] ?? images?.[assetId]?.url) : undefined),
    keep: (assetId: string, file: File) => setUploaded((now) => ({ ...now, [assetId]: URL.createObjectURL(file) })),
  }
}
