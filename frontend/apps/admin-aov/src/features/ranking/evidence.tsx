import { useState } from "react"
import { ImageOff } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@aov/ui/components/dialog"
import { useSourceUrl } from "../files/source-links"
import type { RankingDetail, RankingImage, RankingSource, RankingValue } from "./ranking-api"
import "./evidence.css"

type Area = Pick<RankingSource, "x" | "y" | "width" | "height">

/** The screenshot a number was read from, where the snapshot came with its screenshots. */
export const pictureOf = (detail: RankingDetail, { source }: RankingValue) =>
  source && detail.images.find((image) => image.imageId === source.imageId)

/** Grows an area by some pixels on each side, clamped to the screenshot. */
function around(box: Area, image: RankingImage, padX: number, padY = padX): Area {
  const x = Math.max(0, box.x - padX)
  const y = Math.max(0, box.y - padY)
  return {
    x,
    y,
    width: Math.min(image.width, box.x + box.width + padX) - x,
    height: Math.min(image.height, box.y + box.height + padY) - y,
  }
}

/** The portrait, name and role at the start of the number's row. */
function nameArea(box: Area, image: RankingImage): Area {
  const band = around(box, image, 0, 12)
  return { x: 135, y: band.y, width: Math.min(image.width, 640) - 135, height: band.height }
}

/**
 * One area of a screenshot at the size of its box. The screenshot is drawn once at full size and moved, so every crop
 * of the same page shares one download.
 */
function Crop({
  image,
  url,
  onError,
  area,
  highlight,
  label,
}: {
  image: RankingImage
  url: string | undefined
  onError: () => void
  area: Area
  highlight?: Area
  label: string
}) {
  const percent = (value: number, of: number) => `${(value / of) * 100}%`
  return (
    <span role="img" aria-label={label} className="rke-crop" style={{ aspectRatio: `${area.width} / ${area.height}` }}>
      {url && (
        <img
          src={url}
          alt=""
          draggable={false}
          onError={onError}
          style={{
            width: percent(image.width, area.width),
            left: percent(-area.x, area.width),
            top: percent(-area.y, area.height),
          }}
        />
      )}
      {highlight && (
        <span
          aria-hidden
          className="rke-frame"
          style={{
            left: percent(highlight.x - area.x, area.width),
            top: percent(highlight.y - area.y, area.height),
            width: percent(highlight.width, area.width),
            height: percent(highlight.height, area.height),
          }}
        />
      )}
    </span>
  )
}

/** The number as the game showed it, beside the name on its row; pressing it opens the whole screenshot. */
export function Evidence({
  image,
  source,
  subject,
  name = true,
}: {
  image: RankingImage
  source: RankingSource
  /** Whose number it is and which: the hero, then the name of the number. */
  subject: string
  /** Left out where the name stands above already. */
  name?: boolean
}) {
  const link = useSourceUrl(image.imageId)
  const [broken, setBroken] = useState(false)
  const [whole, setWhole] = useState(false)
  if (link.failed || broken)
    return (
      <p className="rke-gone type-meta">
        <ImageOff aria-hidden className="size-4 shrink-0" /> Không mở được ảnh gốc
      </p>
    )
  const picture = {
    image,
    url: link.url,
    // An expired link is renewed and the picture loads again; a fresh one that fails is a broken picture.
    onError: () => void (link.retry() || setBroken(true)),
  }
  return (
    <>
      <button type="button" className="rke" aria-label={`Xem cả ảnh: ${subject}`} onClick={() => setWhole(true)}>
        {name && <Crop {...picture} area={nameArea(source, image)} label="Tên trên ảnh" />}
        <Crop {...picture} area={around(source, image, 12)} label="Số trên ảnh" />
      </button>
      <Dialog open={whole} onOpenChange={setWhole}>
        <DialogContent className="max-w-[min(96vw,1400px)] sm:max-w-[min(96vw,1400px)]">
          <DialogHeader>
            <DialogTitle>{subject}</DialogTitle>
            <DialogDescription>{image.fileName}</DialogDescription>
          </DialogHeader>
          <Crop
            {...picture}
            area={{ x: 0, y: 0, width: image.width, height: image.height }}
            highlight={source}
            label={`Cả ảnh ${image.fileName}`}
          />
        </DialogContent>
      </Dialog>
    </>
  )
}
