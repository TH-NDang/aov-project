import { useRef, useState } from "react"
import { FileUp, X } from "lucide-react"
import type { MapRelief } from "@aov/ui/lib/battle-map"
import { Button } from "@aov/ui/components/button"
import { IconUpload } from "../auto-chess/guide-fields"
import { readReliefJson, reliefSide } from "./map-edit-model"

/**
 * The photographed ground of the 3D map: one file with the heights and the cameras, and the game picture each camera
 * took. Without it the Wiki shows only the map it draws itself.
 */
export function MapReliefPart({
  relief,
  image,
  upload,
  onChange,
}: {
  relief?: MapRelief | null
  image: (assetId?: string | null) => string | undefined
  upload: (file: File, label: string) => Promise<string>
  onChange?: (relief: MapRelief | null) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState<string>()
  const read = async (file: File) => {
    try {
      onChange?.(readReliefJson(await file.text(), relief))
      setProblem(undefined)
    } catch (error) {
      setProblem(error instanceof SyntaxError ? "Tệp không phải JSON." : (error as Error).message)
    }
  }
  const pick = async (index: number, file: File) => {
    const assetId = await upload(file, `relief picture ${index + 1}`)
    if (relief)
      onChange?.({
        ...relief,
        pictures: relief.pictures.map((picture, at) => (at === index ? { ...picture, assetId } : picture)),
      })
  }
  return (
    <section className="ent-part" aria-label="Ảnh phủ 3D">
      <h2 className="type-section-title">Ảnh phủ 3D</h2>
      <fieldset disabled={!onChange} className="grid gap-3">
        <p className="type-meta max-w-md">
          Ảnh chụp trong game phủ lên địa hình. Chọn tệp địa hình trước, rồi tải ảnh của từng góc chụp. Không có thì
          Wiki chỉ hiện mô hình 3D.
        </p>
        {relief && (
          <div className="flex flex-wrap gap-4">
            {relief.pictures.map(({ assetId }, index) => (
              <div key={index} className="grid justify-items-center gap-1">
                <IconUpload
                  size="lg"
                  src={image(assetId)}
                  label={`Tải ảnh chụp từ ${reliefSide(index)}`}
                  onFile={(file) => pick(index, file)}
                />
                <span className="type-meta">Từ {reliefSide(index)}</span>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => input.current?.click()}>
            <FileUp /> {relief ? "Đổi tệp địa hình" : "Chọn tệp địa hình"}
          </Button>
          {relief && (
            <Button type="button" size="sm" variant="ghost" onClick={() => onChange?.(null)}>
              <X /> Bỏ ảnh phủ
            </Button>
          )}
          <input
            ref={input}
            type="file"
            hidden
            accept="application/json,.json"
            aria-label="Tệp địa hình"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ""
              if (file) void read(file)
            }}
          />
        </div>
        {problem && (
          <p role="alert" className="type-meta text-destructive">
            {problem}
          </p>
        )}
      </fieldset>
    </section>
  )
}
