import { useEffect } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Check, Copy, Download } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import { Progress } from "@aov/ui/components/progress"
import { dubApi, dubKeys } from "@/api/dubbing-api"
import { Panel } from "@/lib/panel"
import { setTheme, useTheme, type Theme } from "@/lib/theme"
import type { Engine, EngineId, Job } from "@/model/project"
import { failure, modelName, size } from "@/model/words"

export const ENGINE_NAMES: Record<EngineId, [name: string, what: string]> = {
  clone: ["Giống người nói", "Theo giọng và cảm xúc của từng câu gốc. Đủ bốn thứ tiếng, chạy chậm."],
  light: ["Giọng có sẵn", "Một giọng đọc chung. Chỉ tiếng Anh và Indonesia, chạy nhanh."],
}

const THEMES: [Theme, string][] = [
  ["system", "Theo máy"],
  ["light", "Sáng"],
  ["dark", "Tối"],
]

export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const theme = useTheme()
  return (
    <Panel title="Cài đặt" open={open} onClose={onClose}>
      <Engines />
      <Translation />
      <section className="flex items-center justify-between gap-4">
        <h3 className="text-sm font-medium">Giao diện</h3>
        <div className="dub-choice">
          {THEMES.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={theme === value} onClick={() => setTheme(value)}>
              {label}
            </button>
          ))}
        </div>
      </section>
    </Panel>
  )
}

function Engines() {
  const client = useQueryClient()
  const { data } = useQuery({
    queryKey: dubKeys.state,
    queryFn: dubApi.state,
    refetchInterval: ({ state }) => (state.data?.jobs.some((job) => job.state !== "failed") ? 700 : false),
  })
  const refresh = () => client.invalidateQueries({ queryKey: dubKeys.state })
  const fetchModel = useMutation({ mutationFn: dubApi.setup, onSettled: refresh })
  const stop = useMutation({ mutationFn: dubApi.stopJob, onSettled: refresh })
  return (
    <section className="grid gap-4">
      {data?.engines.map((engine) => (
        <EngineRow
          key={engine.id}
          engine={engine}
          job={data.jobs.find((job) => job.engine === engine.id)}
          onFetch={() => fetchModel.mutate(engine.id)}
          onStop={(job) => stop.mutate(job.id)}
        />
      ))}
    </section>
  )
}

type RowProps = { engine: Engine; job?: Job; onFetch: () => void; onStop: (job: Job) => void }

function EngineRow({ engine, job, onFetch, onStop }: RowProps) {
  const [name, what] = ENGINE_NAMES[engine.id]
  const working = job && job.state !== "failed"
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2">
      <div>
        <h3 className="text-sm font-medium">{name}</h3>
        <p className="text-sm text-muted-foreground">{what}</p>
      </div>
      {engine.elsewhere ? (
        <span className="text-sm text-muted-foreground">Máy khác tạo</span>
      ) : engine.ready ? (
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Check className="size-4" /> Đã có
        </span>
      ) : working ? (
        <Button variant="ghost" size="sm" onClick={() => onStop(job)}>
          Dừng
        </Button>
      ) : (
        <Button variant="outline" size="sm" onClick={onFetch}>
          <Download /> Tải {size(engine.download)}
        </Button>
      )}
      {working && <Progress className="col-span-2 h-1" value={(100 * job.done) / (job.total || 1)} />}
      {job?.state === "failed" && <p className="col-span-2 text-sm text-destructive">{failure(job.code)}</p>}
    </div>
  )
}

const COMMANDS = ["ant auth login", "ANTHROPIC_API_KEY=…"]

export function Translation() {
  const client = useQueryClient()
  const { data } = useQuery({ queryKey: dubKeys.state, queryFn: dubApi.state })
  // Signing in happens in a terminal; coming back to this page looks again.
  useEffect(() => {
    const look = () => void client.invalidateQueries({ queryKey: dubKeys.state })
    window.addEventListener("focus", look)
    return () => window.removeEventListener("focus", look)
  }, [client])
  if (!data) return null
  return (
    <section className="grid gap-2">
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-sm font-medium">Dịch bằng Claude</h3>
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
          {data.translate.ready ? (
            <>
              <Check className="size-4" /> {modelName(data.translate.model)}
            </>
          ) : (
            "Chưa đăng nhập"
          )}
        </span>
      </div>
      {!data.translate.ready && (
        <>
          <p className="text-sm text-muted-foreground">
            Chạy lệnh đầu trong cửa sổ lệnh, hoặc ghi dòng sau vào tệp .env cạnh chương trình rồi mở lại.
          </p>
          {COMMANDS.map((command) => (
            <div key={command} className="flex items-center justify-between rounded-md bg-muted py-1 pr-1 pl-3">
              <code className="text-sm">{command}</code>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Chép ${command}`}
                onClick={() =>
                  void navigator.clipboard.writeText(command.replace("…", "")).then(() => toast("Đã chép"))
                }
              >
                <Copy />
              </Button>
            </div>
          ))}
        </>
      )}
    </section>
  )
}
