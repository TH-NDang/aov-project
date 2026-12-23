import { useState } from "react"
import { ImageUp, Trash2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import type { SourceUrls } from "../files/source-links"
import type { Build } from "./builds-api"
import { PANEL, panelImageStyle } from "./builds-model"

/**
 * The part of the screenshot a build was read from, cropped out of the full picture, which opens on its own when it is
 * pressed. An editor puts another in its place or takes it off.
 */
export function BuildEvidence({
  build,
  named,
  urls,
  busy,
  onReplace,
  onRemove,
}: {
  build: Build & { imageId: string }
  /** Says which build it is of, where several stand together. */
  named: boolean
  urls: SourceUrls
  busy: boolean
  onReplace?: () => void
  onRemove?: () => void
}) {
  const [broken, setBroken] = useState(false)
  const url = urls.url(build.imageId)
  return (
    <figure className="bst-evidence">
      {broken ? (
        <div className="bst-crop type-meta">Không mở được ảnh gốc</div>
      ) : (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="bst-crop"
          style={{ aspectRatio: `${PANEL.width} / ${PANEL.height}` }}
          title="Mở cả ảnh"
          aria-label={`Mở ảnh gốc của Bộ ${build.position}`}
        >
          {url && (
            <img
              src={url}
              alt=""
              decoding="async"
              style={panelImageStyle()}
              // An expired link is renewed and the picture loads again; a fresh one that fails is a broken picture.
              onError={() => {
                if (!urls.retry(build.imageId)) setBroken(true)
              }}
            />
          )}
        </a>
      )}
      <figcaption className="flex items-center justify-end gap-1">
        {named && <span className="type-meta mr-auto">Bộ {build.position}</span>}
        {onReplace && (
          <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={onReplace}>
            <ImageUp /> Thay ảnh
          </Button>
        )}
        {onRemove && (
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            disabled={busy}
            aria-label={`Bỏ ảnh của Bộ ${build.position}`}
            title="Bỏ ảnh"
            onClick={onRemove}
          >
            <Trash2 />
          </Button>
        )}
      </figcaption>
    </figure>
  )
}
