import { useRef, useState } from "react"
import { FileUp, X } from "lucide-react"
import type { MapContent, MapRelief } from "@aov/ui/lib/battle-map"
import { Button } from "@aov/ui/components/button"
import { IconUpload } from "../auto-chess/guide-fields"
import { figureName, readReliefJson, reliefSide } from "./map-edit-model"

/**
 * The photographed ground of the 3D map: one file with the heights and the cameras, then the pictures it speaks of. Each
 * camera took the map as the game shows it and once more with nothing standing on it, for the ground under the model; the
 * big monsters stand on the first as pictures of their own. Without the file the Wiki shows only the map it draws itself.
 */
export function MapReliefPart({
  content,

  image,
  upload,
  onChange,
}: {
  content: MapContent

  image: (assetId?: string | null) => string | undefined
  upload: (file: File, label: string) => Promise<string>
  onChange?: (relief: MapRelief | null) => void
}) {
  const { relief } = content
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
  const pick = async (index: number, kind: "assetId" | "bareAssetId", file: File) => {
    const id = await upload(file, `${kind === "assetId" ? "relief picture" : "bare ground"} ${index + 1}`)
    if (relief)
      onChange?.({
        ...relief,
        pictures: relief.pictures.map((picture, at) => (at === index ? { ...picture, [kind]: id } : picture)),
      })
  }
  const pickFigure = async (index: number, file: File) => {
    const shown = relief?.figures?.[index]
    const assetId = await upload(file, `relief figure ${shown?.objectCode} ${shown?.side ?? ""}`.trim())
    if (relief)
      onChange?.({
        ...relief,
        figures: relief.figures?.map((figure, at) => (at === index ? { ...figure, assetId } : figure)),
      })
  }
  return (
    <section className="ent-part" aria-label="Ảnh phủ 3D">
      <h2 className="type-section-title">Ảnh phủ 3D</h2>
      <fieldset disabled={!onChange} className="grid gap-3">
        <p className="type-meta max-w-md">
          Ảnh chụp trong game phủ lên địa hình. Chọn tệp địa hình trước, rồi tải ảnh của từng góc chụp. Nền trống là ảnh
          đó đã gỡ trụ và quái, để đặt mô hình 3D lên.
        </p>
        {relief && (
          <div className="flex flex-wrap gap-4">
            {relief.pictures.map(({ assetId }, index) => (
              <Slot
                key={`picture ${index}`}
                name={`Từ ${reliefSide(index)}`}
                label={`Tải ảnh chụp từ ${reliefSide(index)}`}
                src={image(assetId)}
                onFile={(file) => pick(index, "assetId", file)}
              />
            ))}
            {relief.pictures.map(({ bareAssetId }, index) => (
              <Slot
                key={`bare ${index}`}
                name={`Nền trống, ${reliefSide(index)}`}
                label={`Tải nền trống chụp từ ${reliefSide(index)}`}
                src={image(bareAssetId)}
                onFile={(file) => pick(index, "bareAssetId", file)}
              />
            ))}
          </div>
        )}
        {!!relief?.figures?.length && (
          <div className="flex flex-wrap gap-4" role="group" aria-label="Trụ và quái đứng trên ảnh">
            {relief.figures.map((figure, index) => (
              <Slot
                key={`${figure.objectCode} ${figure.side}`}
                name={figureName(content, figure)}
                label={`Tải ảnh tách nền: ${figureName(content, figure)}`}
                src={image(figure.assetId)}
                onFile={(file) => pickFigure(index, file)}
              />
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

/** One picture of the relief: what it is under the place to drop it. */
function Slot({
  name,
  label,
  src,
  onFile,
}: {
  name: string
  label: string
  src?: string
  onFile: (file: File) => Promise<void>
}) {
  return (
    <div className="grid justify-items-center gap-1">
      <IconUpload size="lg" src={src} label={label} onFile={onFile} />
      <span className="type-meta">{name}</span>
    </div>
  )
}
