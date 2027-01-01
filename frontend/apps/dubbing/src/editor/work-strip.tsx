import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { dubApi, dubKeys } from "@/api/dubbing-api"
import { Panel } from "@/lib/panel"
import { IconButton } from "@/lib/tip"
import { isRough, leftToDo } from "@/model/line-state"
import { follows, speaks, type Job, type Money, type Spent, type VoiceChoice } from "@/model/project"
import { leftToSay, voiceKey, voiceOf } from "@/model/voices"
import { dong, jobFailure, lasting, stage, timeLeft } from "@/model/words"
import { Translation } from "@/settings/settings-dialog"
import { voiceName } from "@/settings/voices"
import { addUp, stepRows } from "@/summary/summary"
import { VideoSummary } from "@/summary/summary-dialog"
import { useEditor } from "./use-editor"
import "./work-strip.css"

function spentWords(spent: Spent[], money: Money) {
  const { seconds, usd } = addUp(stepRows(spent))
  if (seconds < 1) return "Tổng kết"
  return `Hết ${lasting(seconds)}${usd ? `, ${dong(usd, money)}` : ""}`
}

/** What the work is at, in words: the step, how much of it is done and how long it still takes. */
function progressWords(job: Job) {
  const counted = job.stage === "speak" && job.total > 0
  const step = counted ? `${stage(job)} ${voiceName(voiceKey(job, job.lang))}` : stage(job)
  const words = counted ? `${step}, câu ${Math.min(job.done + 1, job.total)}/${job.total}` : step
  const share =
    !counted && job.state === "running" && job.total > 0 ? ` ${Math.round((100 * job.done) / job.total)}%` : ""
  return words + share + (job.left ? `, ${timeLeft(job.left)}` : "")
}

/** How many lines hold guessed words. A press goes to the next of them, and after the last to the first again. */
function UnsureLines() {
  const { project, line, select } = useEditor()
  const unsure = project.lines.filter((one) => one.unsure?.length)
  if (unsure.length === 0) return null
  const next = unsure.find((one) => one.start > (line?.start ?? 0)) ?? unsure[0]!
  return (
    <button type="button" className="dub-strip-unsure" onClick={() => select(next.id)}>
      {unsure.length} câu chưa chắc
    </button>
  )
}

export function WorkStrip() {
  const { project, lang, jobs, settled, ask, stop, setAddingVoice } = useEditor()
  const [signIn, setSignIn] = useState(false)
  const [summary, setSummary] = useState(false)
  const { data: program } = useQuery({ queryKey: dubKeys.state, queryFn: dubApi.state })
  const working = jobs.filter((job) => job.state !== "failed" && job.kind !== "export")
  const running = working.find((job) => job.state === "running") ?? working[0]
  const failed = jobs.find((job) => job.state === "failed" && job.kind !== "export")

  const left = leftToDo(project, lang, jobs)
  const { engine } = voiceOf(project, lang)
  function dub() {
    if (!speaks(program, engine, lang) || (follows(engine) && !project.consent)) {
      setAddingVoice(true)
      return
    }
    if (left.translate.length > 0 && !program?.translate.ready) {
      setSignIn(true)
      return
    }
    // What was heard is kept, so only the cutting is done again; translating and speaking follow by themselves.
    if (left.translate.length > 0 && isRough(project)) {
      ask({ kind: "prepare" })
      return
    }
    ask(...(left.translate.length > 0 ? [{ kind: "translate" as const, lang, lines: left.translate }] : []), {
      kind: "speak",
      lang,
      lines: left.speak,
    })
  }
  function retry(job: Job) {
    const voice = { engine: job.engine, speaker: job.speaker } as VoiceChoice
    if (job.kind === "prepare") ask({ kind: "prepare" })
    else if (
      job.kind === "speak" &&
      job.lang &&
      voiceKey(voice, job.lang) !== voiceKey(voiceOf(project, job.lang), job.lang)
    )
      ask({ kind: "speak", lang: job.lang, lines: leftToSay(project, job.lang, voice), voice })
    else dub()
  }

  const signInFirst = (
    <Panel
      title="Cần khóa Claude để dịch"
      note="Bạn cũng có thể tự gõ bản dịch vào từng câu rồi tạo giọng."
      open={signIn}
      onClose={() => setSignIn(false)}
    >
      <Translation />
    </Panel>
  )

  if (running) {
    return (
      <div className="dub-strip" role="status">
        <span className="truncate">{progressWords(running)}</span>
        <Button variant="ghost" size="sm" onClick={() => stop(...working)}>
          Dừng
        </Button>
        <i
          className="dub-strip-share"
          style={{ transform: `scaleX(${running.total ? running.done / running.total : 0})` }}
        />
      </div>
    )
  }

  if (failed) {
    return (
      <div className="dub-strip" role="alert">
        <span className="line-clamp-2 text-destructive">{jobFailure(failed)}</span>
        <span className="flex shrink-0 gap-1">
          <Button variant="outline" size="sm" onClick={() => retry(failed)}>
            Thử lại
          </Button>
          <IconButton label="Bỏ qua" size="icon-sm" onClick={() => stop(failed)}>
            <X />
          </IconButton>
        </span>
        {signInFirst}
      </div>
    )
  }

  if (!settled) return <div className="dub-strip" />

  if (project.lines.length === 0) {
    return (
      <div className="dub-strip">
        <span className="text-muted-foreground">Chưa có lời</span>
        <Button size="sm" onClick={() => ask({ kind: "prepare" })}>
          Lấy lời
        </Button>
      </div>
    )
  }

  return (
    <div className="dub-strip">
      <span className="flex flex-wrap items-center gap-x-3 text-muted-foreground">
        {left.speak.length > 0 ? `Còn ${left.speak.length} câu` : `Đủ giọng cả ${project.lines.length} câu`}
        <UnsureLines />
      </span>
      {left.speak.length === 0 && program && (
        <Button variant="ghost" size="sm" aria-haspopup="dialog" onClick={() => setSummary(true)}>
          {spentWords(project.spent, program.money)}
        </Button>
      )}
      {left.speak.length > 0 && (
        <Button size="sm" onClick={dub}>
          {left.translate.length > 0 ? "Dịch và tạo giọng" : "Tạo giọng"}
        </Button>
      )}
      {signInFirst}
      {summary && <VideoSummary project={project} onClose={() => setSummary(false)} />}
    </div>
  )
}
