import { fetchPublishedSets } from "../files/capture-sets"
import { createCollection, type SourceCollection } from "../files/files-api"
import { findSourceCollection } from "../files/source-collection-files"
import { loadSourceLink } from "../files/source-links"
import { joinPath, safeFileName, sha256Hex, sourceContentType, uploadSourceFile } from "../files/source-upload"
import type { CaptureDetail, CaptureImage, CaptureSummary } from "./builds-api"
import { PANEL } from "./builds-model"

/** Same tolerance as the backend: phones round the 20:9 screen by a few pixels. */
const RATIO_TOLERANCE = 0.03
const PICTURE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"])

/** Where screenshots go when the capture's own collection cannot be found, such as a capture imported by hand. */
const SPARE_COLLECTION = "build-anh-thay"

export const BUILD_IMAGE_ACCEPT = [...PICTURE_TYPES].join(",")

async function sizeOf(file: File) {
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error("Không đọc được ảnh này.")
  const size = { width: bitmap.width, height: bitmap.height }
  bitmap.close()
  return size
}

/** The capture's own collection, where the sync tool put its screenshots, or the shared spare one. */
async function placeFor(
  capture: CaptureSummary,
  folder: string,
): Promise<{ collection: SourceCollection; folder: string }> {
  const published = (await fetchPublishedSets("BUILD_CAPTURE")).find((entry) => entry.set.set.code === capture.code)
  if (published)
    return { collection: published.collection, folder: `raw/builds/${published.set.set.capturedOn}/${folder}` }
  const spare =
    (await findSourceCollection(SPARE_COLLECTION)) ??
    (await createCollection({
      code: SPARE_COLLECTION,
      category: "BUILD_CAPTURE",
      label: "Ảnh của Build đề cử",
      note: "Ảnh màn Chuẩn bị tải lên từ trang Build đề cử.",
      capturedOn: null,
    }))
  return { collection: spare, folder: `${capture.code}/${folder}` }
}

/**
 * Stores a new screenshot of the preparation screen for one build in the private bucket (ADR-030) and returns it as the
 * capture names its screenshots. Only the 20:9 preparation screen is taken, because the card crops the build out of it.
 */
export async function uploadBuildImage(input: {
  capture: CaptureSummary
  heroCode: string | null
  position: number
  file: File
}): Promise<CaptureImage> {
  const { file } = input
  const contentType = sourceContentType(file.name)
  if (!contentType || !PICTURE_TYPES.has(contentType)) throw new Error("Chỉ nhận ảnh PNG, JPG hoặc WEBP.")
  const { width, height } = await sizeOf(file)
  const ratio = PANEL.imageWidth / PANEL.imageHeight
  if (Math.abs(width / height - ratio) / ratio > RATIO_TOLERANCE)
    throw new Error(`Cần ảnh chụp cả màn Chuẩn bị, tỉ lệ 20:9 (ảnh này ${width}×${height}).`)

  const sha256 = await sha256Hex(file)
  const { collection, folder } = await placeFor(input.capture, "thay-anh")
  const extension = file.name.slice(file.name.lastIndexOf(".") + 1).toLowerCase()
  const name = `${input.heroCode ?? "tuong"}-bo-${input.position}-${sha256.slice(0, 12)}.${extension}`
  await uploadSourceFile({ collectionId: collection.id, path: joinPath(folder, name), file, sha256, contentType })
  return { imageId: sha256, fileName: safeFileName(file.name).slice(0, 255) || name, width, height, layout: "PREPARE" }
}

/** Uploads run a few at a time: enough to fill the line, not so many that each one crawls. */
const AT_ONCE = 3

/**
 * Stores screenshots the capture was read from, which an import only names by their SHA-256. A picked file is matched by
 * its bytes, never by its name, so a whole folder can be picked at once; what the capture does not name is left out.
 */
export async function addCapturePictures({
  capture,
  files,
  onStep,
}: {
  capture: CaptureDetail
  files: File[]
  onStep: (done: number) => void
}): Promise<{ added: number; strangers: File[] }> {
  const named = new Map(capture.images.map((image) => [image.imageId, image]))
  const strangers: File[] = []
  let added = 0
  let done = 0
  let place: ReturnType<typeof placeFor> | undefined
  const waiting = [...files]
  const take = async () => {
    for (let file = waiting.shift(); file; file = waiting.shift()) {
      const sha256 = await sha256Hex(file)
      const image = named.get(sha256)
      const contentType = sourceContentType(file.name)
      if (!image || !contentType) strangers.push(file)
      else if (!(await loadSourceLink(sha256))) {
        const { collection, folder } = await (place ??= placeFor(capture, "anh-goc"))
        const path = joinPath(folder, safeFileName(image.fileName) || file.name)
        await uploadSourceFile({ collectionId: collection.id, path, file, sha256, contentType })
        added += 1
      }
      onStep((done += 1))
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, take))
  return { added, strangers }
}
