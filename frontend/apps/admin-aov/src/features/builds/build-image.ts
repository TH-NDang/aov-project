import { fetchPublishedSets } from "../files/capture-sets"
import { createCollection, type SourceCollection } from "../files/files-api"
import { findSourceCollection } from "../files/source-collection-files"
import { joinPath, safeFileName, sha256Hex, sourceContentType, uploadSourceFile } from "../files/source-upload"
import type { CaptureImage, CaptureSummary } from "./builds-api"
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
async function placeFor(capture: CaptureSummary): Promise<{ collection: SourceCollection; folder: string }> {
  const published = (await fetchPublishedSets("BUILD_CAPTURE")).find((entry) => entry.set.set.code === capture.code)
  if (published)
    return { collection: published.collection, folder: `raw/builds/${published.set.set.capturedOn}/thay-anh` }
  const spare =
    (await findSourceCollection(SPARE_COLLECTION)) ??
    (await createCollection({
      code: SPARE_COLLECTION,
      category: "BUILD_CAPTURE",
      label: "Ảnh thay cho Build đề cử",
      note: "Ảnh màn Chuẩn bị tải lên từ trang Build đề cử để thay ảnh của một bộ.",
      capturedOn: null,
    }))
  return { collection: spare, folder: capture.code }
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
  const { collection, folder } = await placeFor(input.capture)
  const extension = file.name.slice(file.name.lastIndexOf(".") + 1).toLowerCase()
  const name = `${input.heroCode ?? "tuong"}-bo-${input.position}-${sha256.slice(0, 12)}.${extension}`
  await uploadSourceFile({ collectionId: collection.id, path: joinPath(folder, name), file, sha256, contentType })
  return { imageId: sha256, fileName: safeFileName(file.name).slice(0, 255) || name, width, height, layout: "PREPARE" }
}
