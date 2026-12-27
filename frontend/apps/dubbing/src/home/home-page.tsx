import { useRef, useState, type CSSProperties } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ReceiptText, Settings2 } from "lucide-react"
import { useNavigate } from "react-router"
import { Button } from "@aov/ui/components/button"
import { dubApi, dubKeys } from "@/api/dubbing-api"
import { IconButton } from "@/lib/tip"
import { SettingsDialog } from "@/settings/settings-dialog"
import { AllSummary } from "@/summary/summary-dialog"
import { NewVideoDialog } from "./new-video-dialog"
import { VideoCard } from "./video-card"
import "./home-page.css"

const WAVE = [22, 46, 74, 58, 96, 70, 40, 62, 88, 54, 30, 66, 100, 78, 48, 26, 58, 82, 44, 20]

export function HomePage() {
  const client = useQueryClient()
  const navigate = useNavigate()
  const [file, setFile] = useState<File | null>(null)
  const [settings, setSettings] = useState(false)
  const [summary, setSummary] = useState(false)
  const { data: state } = useQuery({ queryKey: dubKeys.state, queryFn: dubApi.state })
  const { data: projects } = useQuery({
    queryKey: dubKeys.projects,
    queryFn: dubApi.projects,
    refetchInterval: ({ state }) => (state.data?.some((project) => project.jobs.length) ? 1500 : false),
  })
  const sample = useMutation({
    mutationFn: dubApi.addSample,
    onSuccess(project) {
      client.setQueryData(dubKeys.project(project.id), project)
      void navigate(`/video/${project.id}`)
    },
  })
  return (
    <div className="dub-screen">
      <div className="dub-home">
        <header className="flex h-16 items-center justify-between">
          <h1 className="flex items-center gap-2.5 text-base font-bold">
            <img src="/mark.svg" alt="" className="size-7" />
            Lồng tiếng
          </h1>
          <IconButton label="Cài đặt" onClick={() => setSettings(true)}>
            <Settings2 />
          </IconButton>
        </header>
        <main className="grid gap-10">
          <DropPlace
            onFile={setFile}
            sample={state?.sample && projects?.length === 0 ? () => sample.mutate() : undefined}
            opening={sample.isPending}
          />
          {projects && projects.length > 0 && (
            <section className="grid gap-4">
              <div className="flex items-center justify-between gap-4">
                <h2 className="type-section-title">Video của bạn</h2>
                <Button variant="ghost" size="sm" className="-mr-2" onClick={() => setSummary(true)}>
                  <ReceiptText /> Tổng kết
                </Button>
              </div>
              <ul className="dub-videos">
                {projects.map((project) => (
                  <VideoCard key={project.id} project={project} />
                ))}
              </ul>
            </section>
          )}
        </main>
      </div>
      {file && <NewVideoDialog file={file} onClose={() => setFile(null)} />}
      {summary && projects && <AllSummary projects={projects} onClose={() => setSummary(false)} />}
      <SettingsDialog open={settings} onClose={() => setSettings(false)} />
    </div>
  )
}

type DropProps = { onFile: (file: File) => void; sample?: () => void; opening: boolean }

function DropPlace({ onFile, sample, opening }: DropProps) {
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  return (
    <section
      className="dub-drop"
      data-over={over}
      onDragOver={(event) => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && setOver(false)}
      onDrop={(event) => {
        event.preventDefault()
        setOver(false)
        const [file] = event.dataTransfer.files
        if (file) onFile(file)
      }}
    >
      <div className="dub-drop-wave" aria-hidden>
        {WAVE.map((height, index) => (
          <i key={index} style={{ "--up": `${height}%`, "--down": `${WAVE.at(-index - 1)}%` } as CSSProperties} />
        ))}
      </div>
      <p className="text-base font-medium">Thả video vào đây</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => input.current?.click()}>Chọn video</Button>
        {sample && (
          <Button variant="outline" onClick={sample} disabled={opening}>
            Mở video mẫu
          </Button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="video/*,.mkv,.ts,.flv"
        className="sr-only"
        tabIndex={-1}
        aria-label="Chọn video"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ""
          if (file) onFile(file)
        }}
      />
    </section>
  )
}
