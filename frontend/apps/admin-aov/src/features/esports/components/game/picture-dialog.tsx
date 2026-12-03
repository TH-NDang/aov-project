import { useEffect, useRef, useState, type PointerEvent } from "react"
import { Camera, ImageUp, Maximize2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@aov/ui/components/dialog"
import { Spinner } from "@aov/ui/components/spinner"
import { Switch } from "@aov/ui/components/switch"
import {
  foundWords,
  isWhole,
  regionBetween,
  wholeRegion,
  type PictureThing,
  type Region,
} from "../../model/picture-reading"
import "./picture-dialog.css"

type Point = { x: number; y: number }

/** A region drawn over the picture, in percents of it, for an element placed over the picture. */
const placed = (region: Region, width: number, height: number) => ({
  left: `${(region.x / width) * 100}%`,
  top: `${(region.y / height) * 100}%`,
  width: `${(region.width / width) * 100}%`,
  height: `${(region.height / height) * 100}%`,
})

/** The first image a paste or a drop carries. */
const imageIn = (data: DataTransfer | null) =>
  [...(data?.files ?? [])].find((file) => file.type.startsWith("image/")) ??
  [...(data?.items ?? [])].find((item) => item.kind === "file" && item.type.startsWith("image/"))?.getAsFile() ??
  null

/**
 * The picture taken, with the region that is read. It opens on the whole picture, read at once; a region dragged over
 * it is read by itself, and what was found is framed. Another picture is pasted, dropped or chosen here, and the video
 * is taken again where the browser can.
 */
export function PictureDialog({
  open,
  picture,
  region,
  things,
  reading,
  problem,
  text,
  canRetake,
  onOpenChange,
  onRegion,
  onFile,
  onText,
  onRetake,
}: {
  open: boolean
  picture: { url: string; width: number; height: number } | null
  region: Region | null
  things: PictureThing[]
  reading: boolean
  problem: string | null
  text: boolean
  canRetake: boolean
  onOpenChange: (open: boolean) => void
  onRegion: (region: Region) => void
  onFile: (file: Blob) => void
  onText: (text: boolean) => void
  onRetake: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const [start, setStart] = useState<Point | null>(null)
  const [drawn, setDrawn] = useState<Region | null>(null)

  // A picture pasted while the dialog is open replaces the one in it.
  useEffect(() => {
    if (!open) return
    const paste = (event: ClipboardEvent) => {
      const image = imageIn(event.clipboardData)
      if (!image) return
      event.preventDefault()
      onFile(image)
    }
    window.addEventListener("paste", paste)
    return () => window.removeEventListener("paste", paste)
  }, [open, onFile])

  const at = (event: PointerEvent<HTMLElement>): Point => {
    const rect = box.current!.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) / rect.width) * picture!.width,
      y: ((event.clientY - rect.top) / rect.height) * picture!.height,
    }
  }
  const press = (event: PointerEvent<HTMLDivElement>) => {
    if (!picture || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setStart(at(event))
    setDrawn(null)
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (start && picture) setDrawn(regionBetween(start, at(event), picture.width, picture.height))
  }
  const release = (event: PointerEvent<HTMLDivElement>) => {
    if (!start || !picture) return
    const chosen = regionBetween(start, at(event), picture.width, picture.height)
    setStart(null)
    setDrawn(null)
    // A press without a drag keeps the region as it is.
    if (!isWhole(chosen, picture.width, picture.height)) onRegion(chosen)
  }

  const shown = drawn ?? region
  const whole = !picture || !region || isWhole(region, picture.width, picture.height)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="esp-picture-dialog sm:max-w-5xl"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          const image = imageIn(event.dataTransfer)
          if (!image) return
          event.preventDefault()
          onFile(image)
        }}
      >
        <DialogHeader>
          <DialogTitle>Lấy thông tin</DialogTitle>
          <DialogDescription>Kéo trên ảnh để đọc một vùng gọn hơn, hoặc dán, thả ảnh khác vào đây.</DialogDescription>
        </DialogHeader>
        <div className="esp-picture-tools">
          {canRetake && (
            <Button type="button" size="sm" variant="outline" onClick={onRetake}>
              <Camera aria-hidden /> Chụp lại
            </Button>
          )}
          <Button type="button" size="sm" variant="outline" onClick={() => file.current?.click()}>
            <ImageUp aria-hidden /> Chọn ảnh
          </Button>
          <input
            ref={file}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            hidden
            onChange={(event) => {
              const chosen = event.target.files?.[0]
              event.target.value = ""
              if (chosen) onFile(chosen)
            }}
          />
          {!whole && picture && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onRegion(wholeRegion(picture.width, picture.height))}
            >
              <Maximize2 aria-hidden /> Cả khung
            </Button>
          )}
          <label className="esp-picture-text type-body">
            <Switch checked={text} onCheckedChange={onText} />
            Đọc tên ngọc
          </label>
        </div>
        {picture ? (
          <div
            ref={box}
            className="esp-picture-frame"
            style={{
              aspectRatio: `${picture.width} / ${picture.height}`,
              width: `min(100%, calc(62svh * ${picture.width / picture.height}))`,
            }}
            onPointerDown={press}
            onPointerMove={move}
            onPointerUp={release}
            onPointerCancel={() => {
              setStart(null)
              setDrawn(null)
            }}
          >
            <img src={picture.url} alt="Khung đã lấy" draggable={false} />
            {shown && !isWhole(shown, picture.width, picture.height) && (
              <span className="esp-picture-region" style={placed(shown, picture.width, picture.height)} />
            )}
            {!drawn &&
              things.map((thing) => (
                <span
                  key={thing.key}
                  className="esp-picture-found"
                  data-sure={thing.sure || undefined}
                  title={thing.reference.name}
                  style={placed(thing.box, picture.width, picture.height)}
                />
              ))}
          </div>
        ) : (
          <button type="button" className="esp-picture-empty type-body" onClick={() => file.current?.click()}>
            <ImageUp aria-hidden />
            Bấm để chọn ảnh, hoặc dán, thả ảnh vào đây.
          </button>
        )}
        <DialogFooter className="items-center sm:justify-between">
          <p className="type-body" role="status">
            {reading ? (
              <span className="inline-flex items-center gap-2">
                <Spinner className="size-4" /> Đang đọc{whole ? " cả khung" : " vùng đã chọn"}…
              </span>
            ) : problem ? (
              <span className="text-destructive">{problem}</span>
            ) : picture ? (
              foundWords(things)
            ) : null}
          </p>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Xong
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
