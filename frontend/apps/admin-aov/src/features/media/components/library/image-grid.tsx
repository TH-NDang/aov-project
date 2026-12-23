import type { Ref } from "react"
import { Link } from "react-router"
import { MediaImage } from "@/components/media-image"
import type { LibraryImage } from "../../api/image-library-api"
import { imageCaption, imageName, needsSource } from "../../model/image-library"
import { CREDIT_FORM } from "../credit/credit-form"
import "./image-grid.css"

/** The images of a filter as tiles: a click opens one, a tick chooses it for a source shared by many. */
export function ImageGrid({
  images,
  shape,
  open,
  beside,
  linkOf,
  picked,
  marksGaps,
  onPick,
  list,
  onStep,
}: {
  images: readonly LibraryImage[]
  shape: string
  /** The image being read. */
  open: string
  /** What is opened stands next to the list. */
  beside: boolean
  linkOf: (id: string) => string
  /** The images chosen, or none while nobody may change them. */
  picked: ReadonlySet<string> | null
  /** In a list of all images the ones without a source carry a mark. */
  marksGaps: boolean
  /** `range` takes everything since the last one chosen. */
  onPick: (image: LibraryImage, range: boolean) => void
  list: Ref<HTMLUListElement>
  onStep: (event: React.KeyboardEvent) => void
}) {
  return (
    <ul ref={list} className="img-grid" data-shape={shape} aria-label="Ảnh" onKeyDown={onStep}>
      {images.map((image) => {
        const gap = needsSource(image)
        const pickable = !!picked && gap
        const chosen = !!picked?.has(image.id)
        return (
          <li key={image.id} className="img-tile" data-picked={chosen || undefined}>
            <Link
              to={{ search: linkOf(image.id) }}
              replace={beside}
              state={{ fromList: !beside }}
              data-entry={image.id}
              aria-current={image.id === open && !picked?.size ? "page" : undefined}
              className="img-open"
              title={imageName(image)}
              // While images are being chosen, the whole tile is the tick box.
              onClick={(event) => {
                if (!picked?.size || event.ctrlKey || event.metaKey) return
                event.preventDefault()
                if (pickable) onPick(image, event.shiftKey)
              }}
              onKeyDown={(event) => {
                if (event.key !== " " || !pickable) return
                event.preventDefault()
                onPick(image, event.shiftKey)
              }}
            >
              <MediaImage path={image.currentUrl} className="img-art" />
              <span className="img-caption">{imageCaption(image)}</span>
              {marksGaps && gap && <span role="img" aria-label="Thiếu nguồn" className="img-gap" title="Thiếu nguồn" />}
            </Link>
            {pickable && (
              <label className="img-tick">
                <input
                  type="checkbox"
                  form={CREDIT_FORM}
                  aria-label={`Chọn ${imageName(image)}`}
                  checked={chosen}
                  onChange={(event) => onPick(image, (event.nativeEvent as MouseEvent).shiftKey)}
                />
              </label>
            )}
          </li>
        )
      })}
    </ul>
  )
}
