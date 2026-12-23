import { useRef, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { Download } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { errorMessage } from "@/lib/api/errors"
import { fetchSourceFile, openSourceCollection } from "../../files/source-collection-files"
import { gameModeApi, uploadModeImage, type AdminGuide } from "../game-mode-api"
import {
  GUIDE_SOURCE,
  guideContentFromManifest,
  guideIconPaths,
  iconsWithoutSource,
  importedImageSource,
  mapLimit,
  retry,
  type GuideManifest,
} from "../game-mode-import"

/** A mode without a guide yet: read in from the encyclopedia kept among the source files, or started empty. */
export function StartGuide({
  modeId,
  canWrite,
  onCreated,
}: {
  modeId: string
  canWrite: boolean
  onCreated: (guide: AdminGuide) => void
}) {
  const [progress, setProgress] = useState("")
  // Icons uploaded by an earlier attempt on this page; running the import again only uploads the rest.
  const uploaded = useRef(new Map<string, string>())
  const run = useMutation({
    mutationFn: async (fromResources: boolean) => {
      if (!fromResources) return gameModeApi.startGuide(modeId, "Nháp trống")
      const source = await openSourceCollection(GUIDE_SOURCE.collection)
      const manifest = await source.json<GuideManifest>(GUIDE_SOURCE.manifest)
      const unsourced = iconsWithoutSource(manifest)
      if (unsourced.length)
        throw new Error(
          `${unsourced.length} biểu tượng chưa có nguồn trong dữ liệu, ví dụ ${unsourced[0]}. Chưa tải ảnh nào.`,
        )
      const paths = guideIconPaths(manifest)
      // Every icon must be in the collection before anything is uploaded, so a guide never starts half illustrated.
      const links = await source.links(paths.map((path) => GUIDE_SOURCE.folder + path))
      const absent = paths.filter((path) => !links.has(GUIDE_SOURCE.folder + path))
      if (absent.length)
        throw new Error(
          `${absent.length} biểu tượng chưa có trong bộ tệp nguồn ${GUIDE_SOURCE.collection}, ví dụ ${absent[0]}. Chưa tải ảnh nào.`,
        )
      let done = 0
      const assets = uploaded.current
      await mapLimit(paths, 4, async (path) => {
        if (assets.has(path)) {
          setProgress(`Đã tải ${++done}/${paths.length} ảnh…`)
          return
        }
        const image = await fetchSourceFile(links.get(GUIDE_SOURCE.folder + path)!)
        if (image.ok) {
          const blob = await image.blob()
          const name = path.slice(path.lastIndexOf("/") + 1)
          assets.set(
            path,
            await retry(() =>
              uploadModeImage(
                new File([blob], name, { type: blob.type || "image/jpeg" }),
                "AUTO_CHESS_ICON",
                importedImageSource(manifest.imageSources?.[path])!,
              ),
            ),
          )
        }
        setProgress(`Đã tải ${++done}/${paths.length} ảnh…`)
      })
      return gameModeApi.startGuide(
        modeId,
        `Nhập ${manifest.edition ?? "Bách khoa"}`,
        guideContentFromManifest(manifest, assets),
      )
    },
    onSuccess: onCreated,
    meta: { silent: true },
  })
  return (
    <section className="rvp-form" aria-label="Chưa có cẩm nang">
      <p className="type-body">
        Chế độ này chưa có cẩm nang. Nhập bản chép Bách khoa ngày 08/11/2026 (58 quân cờ, 27 Phe/Nghề, 22 trang bị, 82
        chúc phúc, 247 biểu tượng) hoặc bắt đầu từ trang trống. Người đọc chỉ thấy sau khi bạn xuất bản.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={!canWrite || run.isPending} onClick={() => run.mutate(true)}>
          <Download /> Nhập Bách khoa
        </Button>
        <Button variant="outline" disabled={!canWrite || run.isPending} onClick={() => run.mutate(false)}>
          Bắt đầu trống
        </Button>
      </div>
      {progress && (
        <p role="status" className="type-meta">
          {progress}
        </p>
      )}
      {run.isError && (
        <p role="alert" className="type-body text-destructive">
          {errorMessage(run.error)}
        </p>
      )}
    </section>
  )
}
