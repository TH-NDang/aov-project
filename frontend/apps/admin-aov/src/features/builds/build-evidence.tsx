import { useRef, useState } from "react"
import { ExternalLink, ImagePlus, ImageUp, Trash2, Undo2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { cn } from "@aov/ui/lib/utils"
import { confirmAction } from "@/components/confirm-dialog"
import { errorMessage } from "@/lib/api/errors"
import { useSourceUrl } from "../files/source-links"
import type { Build, CaptureDetail } from "./builds-api"
import { BUILD_IMAGE_ACCEPT, uploadBuildImage } from "./build-image"
import { PANEL, panelImageStyle } from "./builds-model"
import { useChangeBuildImage } from "./use-builds"

/** The part of the screenshot with the build, cropped from the full image, which opens on its own when clicked. */
function Picture({ imageId, label }: { imageId: string | null; label: string }) {
  const link = useSourceUrl(imageId)
  const [broken, setBroken] = useState(false)
  if (!imageId || !link.url || link.failed || broken)
    return (
      <div
        className="grid place-items-center rounded-md bg-muted type-meta text-muted-foreground"
        style={{ aspectRatio: `${PANEL.width} / ${PANEL.height}` }}
      >
        {!imageId ? "Không có ảnh" : link.failed || broken ? "Không mở được ảnh gốc" : ""}
      </div>
    )
  const url = link.url
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="group relative block overflow-hidden rounded-md bg-muted"
      style={{ aspectRatio: `${PANEL.width} / ${PANEL.height}` }}
      aria-label={`Mở ảnh gốc của ${label}`}
    >
      <img
        src={url}
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute max-w-none"
        style={panelImageStyle()}
        onError={() => {
          // An expired link is renewed and the picture loads again; a fresh one that fails is a broken picture.
          if (!link.retry()) setBroken(true)
        }}
      />
      <span className="absolute right-1.5 bottom-1.5 inline-flex items-center gap-1 rounded bg-background/85 px-1.5 py-0.5 type-meta opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
        <ExternalLink className="size-3.5" /> Ảnh gốc
      </span>
    </a>
  )
}

/**
 * The screenshot a build was read from, with what an editor can do to it: put another screenshot of the preparation
 * screen in its place (picked or dropped on it) or take it off. The capture keeps every screenshot, so the last change
 * can be undone while nothing else changed the build.
 */
export function BuildEvidence({
  capture,
  build,
  heroCode,
  canChange,
}: {
  capture: CaptureDetail
  build: Build
  heroCode: string | null
  /** False for a reader, and while the build is being edited or saved, so two writes never race on its version. */
  canChange: boolean
}) {
  const change = useChangeBuildImage(capture.id)
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  /** What the build showed before the last change, offered back until the build changes again. */
  const [undo, setUndo] = useState<{ imageId: string | null; version: number } | null>(null)
  const label = `bộ ${build.position}`
  const busy = change.isPending

  const run = (image: Parameters<typeof change.mutate>[0]["image"], keepUndo = true) => {
    setError(null)
    const before = build.imageId
    change.mutate(
      { buildId: build.id, expectedVersion: build.version, image },
      {
        onSuccess: ({ reviewed }) => setUndo(keepUndo ? { imageId: before, version: reviewed.build.version } : null),
        onError: (failure) => setError(errorMessage(failure)),
      },
    )
  }
  const replace = (file: File | undefined) => {
    if (!file || !canChange || busy) return
    run(() => uploadBuildImage({ capture, heroCode, position: build.position, file }))
  }
  const remove = async () => {
    const accepted = await confirmAction({
      title: `Xóa ảnh của bộ ${build.position}?`,
      description: "Bộ này sẽ không còn ảnh để đối chiếu. Ảnh vẫn nằm trong Tệp nguồn của lần chụp.",
      confirmLabel: "Xóa ảnh",
    })
    if (accepted) run(null)
  }
  const restore = () => {
    if (!undo) return
    const previous = undo.imageId && capture.images.find((image) => image.imageId === undo.imageId)
    if (undo.imageId && !previous) return setError("Không tìm thấy ảnh cũ trong lần chụp.")
    run(previous ? async () => previous : null, false)
  }
  const undoable = undo && undo.version === build.version

  return (
    <div className="grid gap-1.5">
      <div
        className={cn("relative rounded-md", dragging && "ring-2 ring-ring ring-offset-2 ring-offset-background")}
        onDragOver={(event) => {
          if (!canChange || busy || !event.dataTransfer.types.includes("Files")) return
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          if (!canChange || busy) return
          event.preventDefault()
          setDragging(false)
          replace(event.dataTransfer.files[0])
        }}
      >
        <Picture imageId={build.imageId} label={label} />
        {busy && (
          <div className="absolute inset-0 grid place-items-center rounded-md bg-background/70 type-meta">
            Đang lưu ảnh…
          </div>
        )}
      </div>
      {canChange && (
        <div className="flex flex-wrap items-center gap-1">
          <input
            ref={input}
            type="file"
            accept={BUILD_IMAGE_ACCEPT}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(event) => {
              replace(event.target.files?.[0])
              event.target.value = ""
            }}
          />
          <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => input.current?.click()}>
            {build.imageId ? <ImageUp className="size-4" /> : <ImagePlus className="size-4" />}
            {build.imageId ? "Thay ảnh" : "Thêm ảnh"}
          </Button>
          {build.imageId && (
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={remove}>
              <Trash2 className="size-4" /> Xóa ảnh
            </Button>
          )}
          {undoable && (
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={restore}>
              <Undo2 className="size-4" /> Hoàn tác
            </Button>
          )}
        </div>
      )}
      {error && <p className="type-meta text-destructive">{error}</p>}
    </div>
  )
}
