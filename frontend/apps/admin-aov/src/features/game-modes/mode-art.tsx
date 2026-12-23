import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { ImagePlus, LoaderCircle } from "lucide-react"
import { uploadModeImage } from "./game-mode-api"

const TYPES = ["image/png", "image/jpeg", "image/webp"]

/**
 * The picture of a mode. Another one is dropped on it or picked from the button in its corner; where there is none yet,
 * the whole place asks for one.
 */
export function ModeArt({
  name,
  src,
  onChange,
}: {
  name: string
  src?: string
  /** Takes the uploaded picture; none for someone who may only read. */
  onChange?: (assetId: string, file: File) => void
}) {
  const [over, setOver] = useState(false)
  const upload = useMutation({
    mutationFn: (file: File) =>
      uploadModeImage(file, "GAME_MODE_ART", {
        type: "GAME_CLIENT",
        label: "Ảnh chế độ trong Liên Quân Mobile",
        note: `Uploaded mode art: ${file.name}`,
      }),
  })
  const take = (file?: File) => {
    if (file && onChange && !upload.isPending) upload.mutate(file, { onSuccess: (assetId) => onChange(assetId, file) })
  }
  return (
    <div
      className="gmp-art"
      data-empty={!src || undefined}
      data-over={over || undefined}
      onDragOver={(event) => {
        if (!onChange || !event.dataTransfer.types.includes("Files")) return
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        if (!onChange) return
        event.preventDefault()
        setOver(false)
        take([...event.dataTransfer.files].find((file) => TYPES.includes(file.type)))
      }}
    >
      {src && <img src={src} alt={`Ảnh chế độ ${name}`} />}
      {onChange ? (
        <label className="gmp-art-pick type-label">
          {upload.isPending ? <LoaderCircle aria-hidden className="animate-spin" /> : <ImagePlus aria-hidden />}
          {upload.isPending ? "Đang tải ảnh…" : src ? "Đổi ảnh" : "Chọn hoặc thả ảnh vào đây"}
          <input
            type="file"
            className="sr-only"
            accept={TYPES.join(",")}
            disabled={upload.isPending}
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ""
              take(file)
            }}
          />
        </label>
      ) : (
        !src && <p className="type-meta">Chưa có ảnh</p>
      )}
    </div>
  )
}
