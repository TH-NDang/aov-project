import { useMutation } from "@tanstack/react-query"
import { FileUp } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { errorMessage } from "@/lib/api/errors"
import { gameModeApi, type AdminMap } from "../game-mode-api"
import { emptyMap, readMapJson } from "./map-edit-model"

/** A mode without a map yet: started empty, or read from the file of another one. */
export function StartMap({
  modeId,
  canWrite,
  onCreated,
}: {
  modeId: string
  canWrite: boolean
  onCreated: (map: AdminMap) => void
}) {
  const run = useMutation({
    meta: { silent: true },
    mutationFn: async (file: File | null) =>
      file
        ? gameModeApi.startMap(modeId, `Nhập ${file.name}`, readMapJson(await file.text()))
        : gameModeApi.startMap(modeId, "Nháp trống", emptyMap()),
    onSuccess: onCreated,
  })
  return (
    <section className="rvp-form" aria-label="Chưa có bản đồ">
      <p className="type-body">
        Chế độ này chưa có bản đồ. Bắt đầu từ trang trống, hoặc nhập tệp JSON tải từ bản đồ khác. Người đọc chỉ thấy sau
        khi bạn xuất bản.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={!canWrite || run.isPending} onClick={() => run.mutate(null)}>
          Bắt đầu trống
        </Button>
        <Button asChild variant="outline" disabled={!canWrite || run.isPending}>
          <label className="cursor-pointer">
            <FileUp /> Nhập tệp JSON
            <input
              type="file"
              className="sr-only"
              accept="application/json,.json"
              disabled={!canWrite || run.isPending}
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ""
                if (file) run.mutate(file)
              }}
            />
          </label>
        </Button>
      </div>
      {run.isError && (
        <p role="alert" className="type-body text-destructive">
          {errorMessage(run.error)}
        </p>
      )}
    </section>
  )
}
