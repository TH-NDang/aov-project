import { useEffect, useState, type ReactNode } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Check, Download } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { Progress } from "@aov/ui/components/progress"
import { dubApi, dubKeys } from "@/api/dubbing-api"
import { ApiError } from "@/lib/api"
import { Panel } from "@/lib/panel"
import { setTheme, useTheme, type Theme } from "@/lib/theme"
import type { Engine, EngineId, Job } from "@/model/project"
import { failure, jobFailure, modelName, size } from "@/model/words"
import { OwnNames } from "./own-names"

export const ENGINE_NAMES: Record<EngineId, [name: string, what: string]> = {
  clone: ["Giống người nói", "Theo giọng và cảm xúc của từng câu gốc. Đủ bốn thứ tiếng, chạy chậm."],
  near: ["Gần giống", "Phỏng theo giọng người nói. Chỉ tiếng Anh, chạy nhanh."],
  light: ["Giọng có sẵn", "Một giọng đọc chung. Chỉ tiếng Anh và Indonesia, chạy nhanh."],
}

const THEMES: [Theme, string][] = [
  ["system", "Theo máy"],
  ["light", "Sáng"],
  ["dark", "Tối"],
]

type SettingsProps = {
  open: boolean
  onClose: () => void
  /** What is set for the video on screen alone. */
  children?: ReactNode
}

export function SettingsDialog({ open, onClose, children }: SettingsProps) {
  const theme = useTheme()
  return (
    <Panel title="Cài đặt" open={open} onClose={onClose}>
      {children}
      <Engines />
      <Translation />
      <OwnNames />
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
      ) : engine.blocked ? (
        <span className="text-sm text-muted-foreground">Windows chặn</span>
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
      {job?.state === "failed" && <p className="col-span-2 text-sm text-destructive">{jobFailure(job)}</p>}
    </div>
  )
}

/** Where a key is made. */
const KEYS = "https://platform.claude.com/keys/api-keys"

export function Translation() {
  const client = useQueryClient()
  const { data } = useQuery({ queryKey: dubKeys.state, queryFn: dubApi.state })
  const [changing, setChanging] = useState(false)
  const refresh = () => client.invalidateQueries({ queryKey: dubKeys.state })
  const putKey = useMutation({
    mutationFn: dubApi.putKey,
    meta: { silent: true },
    onSuccess: async () => {
      await refresh()
      setChanging(false)
      toast("Đã lưu khóa")
    },
  })
  // A key can be written down elsewhere too; coming back to this page looks again.
  useEffect(() => {
    const look = () => void client.invalidateQueries({ queryKey: dubKeys.state })
    window.addEventListener("focus", look)
    return () => window.removeEventListener("focus", look)
  }, [client])
  if (!data) return null
  const { ready, model, here } = data.translate
  return (
    <section className="grid gap-3">
      <div className="flex min-h-8 items-center justify-between gap-4">
        <h3 className="text-sm font-medium">Dịch bằng Claude</h3>
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
          {ready ? (
            <>
              <Check className="size-4" /> {modelName(model)}
              {here && !changing && (
                <Button variant="ghost" size="sm" className="-mr-2" onClick={() => setChanging(true)}>
                  Đổi khóa
                </Button>
              )}
            </>
          ) : (
            "Chưa có khóa"
          )}
        </span>
      </div>
      {!here && !ready && (
        <p className="text-sm text-muted-foreground">Đặt ANTHROPIC_API_KEY ở máy chủ rồi mở lại chương trình.</p>
      )}
      {here && (changing || !ready) && (
        <form
          className="grid gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            putKey.mutate(String(new FormData(event.currentTarget).get("key")).trim())
          }}
        >
          <div className="flex gap-2">
            <Input
              name="key"
              type="password"
              aria-label="Khóa Claude API"
              placeholder="Dán khóa sk-ant-…"
              autoComplete="off"
              aria-invalid={putKey.isError}
              aria-describedby="key-note"
              minLength={8}
              required
            />
            <Button type="submit" disabled={putKey.isPending}>
              {putKey.isPending ? "Đang thử" : "Lưu"}
            </Button>
          </div>
          <p id="key-note" role="status" className="text-sm text-muted-foreground">
            {putKey.isError ? (
              <span className="text-destructive">
                {failure(putKey.error instanceof ApiError ? putKey.error.code : "")}
              </span>
            ) : (
              <>
                Khóa chỉ nằm trên máy này.{" "}
                <a className="underline underline-offset-4" href={KEYS} target="_blank" rel="noreferrer">
                  Tạo khóa
                </a>
              </>
            )}
          </p>
        </form>
      )}
    </section>
  )
}
