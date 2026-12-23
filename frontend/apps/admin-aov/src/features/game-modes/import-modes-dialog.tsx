import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Button } from "@aov/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@aov/ui/components/dialog"
import { errorMessage } from "@/lib/api/errors"
import { fetchSourceFile, openSourceCollection } from "../files/source-collection-files"
import { gameModeApi, gameModeKeys, uploadModeImage } from "./game-mode-api"
import { importedImageSource, modeContentFromManifest, MODES_SOURCE, type ModeManifestEntry } from "./game-mode-import"

/**
 * Creates the modes of the lobby manifest that do not exist yet, uploading their cleaned art. The manifest and the art
 * come from the `sanh-che-do` source collection through presigned links (ADR-030), so a built Admin can run it too.
 */
export function ImportModesDialog({
  existing,
  canPublish,
  onClose,
}: {
  existing: Set<string>
  canPublish: boolean
  onClose: () => void
}) {
  const client = useQueryClient()
  const [publish, setPublish] = useState(false)
  const [log, setLog] = useState<string[]>([])
  const run = useMutation({
    mutationFn: async () => {
      const source = await openSourceCollection(MODES_SOURCE.collection)
      const manifest = await source.json<{ modes: ModeManifestEntry[] }>(MODES_SOURCE.manifest)
      // A new mode takes the last place of its group, so they are made in the order of the lobby.
      const modes = manifest.modes.sort((a, b) => a.order - b.order)
      const say = (line: string) => setLog((current) => [...current, line])
      // Links last ten minutes, which covers the art of every new mode in one run.
      const arts = await source.links(
        modes.flatMap((entry) => (!existing.has(entry.code) && entry.art ? [entry.art] : [])),
      )
      for (const entry of modes) {
        if (existing.has(entry.code)) {
          say(`Bỏ qua ${entry.name}: đã có.`)
          continue
        }
        let artAssetId: string | null = null
        const artSource = importedImageSource(entry.artSource)
        if (entry.art && !artSource) say(`${entry.name}: ảnh chưa có nguồn trong che-do.json, chưa tải.`)
        else if (entry.art && artSource) {
          const link = arts.get(entry.art)
          const image = link ? await fetchSourceFile(link) : null
          if (image?.ok) {
            const blob = await image.blob()
            artAssetId = await uploadModeImage(
              new File([blob], `${entry.code}.png`, { type: blob.type || "image/png" }),
              "GAME_MODE_ART",
              artSource,
            )
          } else say(`${entry.name}: bộ tệp nguồn ${MODES_SOURCE.collection} chưa có ảnh ${entry.art}, chưa tải.`)
        }
        const created = await gameModeApi.create({
          code: entry.code,
          name: entry.name,
          group: entry.group,
          content: modeContentFromManifest(entry, artAssetId),
        })
        if (publish && canPublish) {
          await gameModeApi
            .modeRevisions(created.id)
            .publish(created.revision.id, created.revision.version, "Nhập từ ảnh sảnh 08/11/2026")
          say(`Đã tạo và xuất bản ${entry.name}.`)
        } else say(`Đã tạo nháp ${entry.name}.`)
      }
    },
    onSettled: () => void client.invalidateQueries({ queryKey: gameModeKeys.all }),
    meta: { silent: true },
  })
  return (
    <Dialog open onOpenChange={(open) => !open && !run.isPending && onClose()}>
      <DialogContent className="max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nhập chế độ từ tệp nguồn</DialogTitle>
          <DialogDescription>
            Tạo bản nháp kèm ảnh cho các chế độ của bộ tệp {MODES_SOURCE.collection} mà Wiki chưa có. Chế độ đã có giữ
            nguyên.
          </DialogDescription>
        </DialogHeader>
        {canPublish && (
          <label className="type-body flex items-center gap-2">
            <input type="checkbox" checked={publish} onChange={(event) => setPublish(event.target.checked)} />
            Xuất bản luôn sau khi tạo
          </label>
        )}
        {log.length > 0 && (
          <ul className="type-meta grid max-h-60 gap-0.5 overflow-y-auto">
            {log.map((line, at) => (
              <li key={at}>{line}</li>
            ))}
          </ul>
        )}
        {run.isError && <p className="type-body text-destructive">{errorMessage(run.error)}</p>}
        <DialogFooter>
          <Button disabled={run.isPending} onClick={() => run.mutate()}>
            {run.isPending ? "Đang nhập…" : run.isSuccess ? "Nhập lại phần còn thiếu" : "Bắt đầu nhập"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
