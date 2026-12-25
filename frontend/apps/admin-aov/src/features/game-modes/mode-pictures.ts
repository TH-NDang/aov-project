import { uploadModeImage } from "./game-mode-api"
import type { usePictures } from "./use-pictures"

const SOURCE = { type: "GAME_CLIENT", label: "Ảnh chế độ trong Liên Quân Mobile" } as const

/** The small pictures inside a mode: those of its rules and the icons of what only it has. */
export function modePictures({ pictureOf, keep }: ReturnType<typeof usePictures>) {
  const upload = async (file: File, kind: "GAME_MODE_ART" | "AUTO_CHESS_ICON", what: string) => {
    const assetId = await uploadModeImage(file, kind, { ...SOURCE, note: `Uploaded ${what}: ${file.name}` })
    keep(assetId, file)
    return assetId
  }
  return {
    of: pictureOf,
    uploadArt: (file: File) => upload(file, "GAME_MODE_ART", "rule picture"),
    uploadIcon: (file: File) => upload(file, "AUTO_CHESS_ICON", "mode item icon"),
  }
}

export type ModePictures = ReturnType<typeof modePictures>
