import { useState } from "react"
import { Download } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Checkbox } from "@aov/ui/components/checkbox"
import { Progress } from "@aov/ui/components/progress"
import { exportUrl } from "@/api/dubbing-api"
import { Panel } from "@/lib/panel"
import { voicedCount } from "@/model/line-state"
import { shortName } from "@/model/project"
import { voiceKey, voiceOf } from "@/model/voices"
import { jobFailure, size } from "@/model/words"
import { voiceName } from "@/settings/voices"
import { useEditor } from "./use-editor"

const FILES = [
  { kind: "sound", ending: "m4a", name: "Tiếng cho YouTube", what: "Thêm vào video đang có, ở mục Ngôn ngữ" },
  { kind: "video", ending: "mp4", name: "Video đã lồng tiếng", what: "Hình giữ nguyên như bản gốc" },
  { kind: "subtitles", ending: "srt", name: "Phụ đề", what: "Khớp với giọng mới" },
] as const

type Kind = (typeof FILES)[number]["kind"]

export function ExportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { project, lang, jobs, versions, ask, stop } = useEditor()
  const [wanted, setWanted] = useState<Kind[]>(FILES.map(({ kind }) => kind))
  const said = voicedCount(project, lang)
  const missing = project.lines.length - said
  const job = jobs.find((one) => one.kind === "export" && one.lang === lang)
  const working = job && job.state !== "failed"
  const made = project.exports[lang]
  const voice = voiceKey(voiceOf(project, lang), lang)
  const fresh = made && !made.old && (made.voice ?? voice) === voice ? made : undefined
  const ready = (ending: string) => fresh?.files.find((file) => file.name.endsWith(`.${ending}`))
  const all = FILES.every(({ kind, ending }) => !wanted.includes(kind) || ready(ending))
  return (
    <Panel
      title={`Xuất tiếng ${shortName(lang)}${versions.length > 1 ? `, ${voiceName(voice)}` : ""}`}
      note={missing > 0 ? `${missing} câu chưa có giọng sẽ chỉ còn tiếng nền.` : undefined}
      open={open}
      onClose={onClose}
      foot={
        <>
          {job?.state === "failed" && <p className="flex-1 text-sm text-destructive">{jobFailure(job)}</p>}
          {working ? (
            <>
              <Progress className="h-1 flex-1" value={(100 * job.done) / (job.total || 1)} aria-label="Đang xuất" />
              <Button variant="ghost" onClick={() => stop(job)}>
                Dừng
              </Button>
            </>
          ) : (
            <Button
              variant={all ? "outline" : "default"}
              disabled={said === 0 || wanted.length === 0}
              onClick={() => ask({ kind: "export", lang, files: wanted })}
            >
              {all ? "Xuất lại" : "Xuất"}
            </Button>
          )}
        </>
      }
    >
      <ul className="grid gap-1">
        {FILES.map(({ kind, ending, name, what }) => {
          const file = ready(ending)
          return (
            <li key={kind} className="flex min-h-14 items-center gap-3">
              <label className="flex flex-1 items-center gap-3">
                <Checkbox
                  checked={wanted.includes(kind)}
                  disabled={working}
                  onCheckedChange={(checked) =>
                    setWanted((now) => (checked ? [...now, kind] : now.filter((one) => one !== kind)))
                  }
                />
                <span>
                  <span className="block text-sm font-medium">{name}</span>
                  <span className="block text-sm text-muted-foreground">{what}</span>
                </span>
              </label>
              {file && fresh && (
                <Button asChild variant="outline" size="sm">
                  <a href={exportUrl(project.id, file.name, fresh.at)} download>
                    <Download /> {size(file.size)}
                  </a>
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      <p className="text-sm text-muted-foreground">Khi đăng, nhớ bật nhãn nội dung do AI tạo.</p>
    </Panel>
  )
}
