import { useEffect, useRef, useState } from "react"
import { Check, MoreHorizontal, Play, RefreshCw } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Spinner } from "@aov/ui/components/spinner"
import { IconButton } from "@/lib/tip"
import { changeDub, writeLine } from "@/model/edits"
import { dubOf, LANG_NAMES, LANG_TAGS, type Job, type Line } from "@/model/project"
import { clock } from "@/model/words"
import { LineMenu } from "./line-menu"
import { LineStateMark } from "./line-state-mark"
import { LineText } from "./line-text"
import { UnsureWords } from "./unsure-words"
import { useEditor } from "./use-editor"
import { WorkStrip } from "./work-strip"
import "./script-pane.css"

/** The script: every line as it was said, and under it as it is said now. Both are written over in place. */
export function ScriptPane() {
  const { project } = useEditor()
  return (
    <section className="dub-script" aria-label="Lời">
      <WorkStrip />
      {project.lines.length > 0 ? <ScriptLines /> : <FirstSteps />}
    </section>
  )
}

function ScriptLines() {
  const { project, line: current } = useEditor()
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [current?.id])
  return (
    <ol ref={list} className="dub-script-lines">
      {project.lines.map((line, index) => (
        <ScriptRow key={line.id} line={line} index={index} />
      ))}
    </ol>
  )
}

function ScriptRow({ line, index }: { line: Line; index: number }) {
  const {
    project,
    lang,
    line: current,
    states,
    change,
    select,
    playLine,
    speak,
    canSpeak,
    hasVoice,
    player,
  } = useEditor()
  const [open, setOpen] = useState(false)
  const dub = dubOf(project, lang, line.id)
  const state = states[index]!
  const busy = state.kind === "making" || state.kind === "waiting"

  function next() {
    const after = project.lines[index + 1]
    if (!after) return
    select(after.id)
    document.querySelector<HTMLElement>(`[data-line="${after.id}"] [data-field="dub"]`)?.focus()
  }

  return (
    <li
      className="dub-row"
      data-line={line.id}
      aria-current={line.id === current?.id}
      onClick={(event) => {
        if (!(event.target as Element).closest("button, textarea")) select(line.id)
      }}
    >
      <button type="button" className="dub-row-time" onClick={() => select(line.id)}>
        {clock(line.start)}
      </button>
      <div>
        <LineText
          className="dub-row-original"
          field="original"
          lang={LANG_TAGS[project.spoken]}
          label={`Lời gốc câu ${index + 1}`}
          placeholder="Lời gốc"
          value={line.text}
          onSave={(text) => change(writeLine(project, line.id, text))}
          onFocus={() => select(line.id)}
        />
        <UnsureWords line={line} />
        <LineText
          className="dub-row-dub"
          field="dub"
          lang={LANG_TAGS[lang]}
          label={`${LANG_NAMES[lang]} câu ${index + 1}`}
          placeholder={LANG_NAMES[lang]}
          value={dub.text ?? ""}
          onSave={(text) => change(changeDub(project, lang, line.id, { text }))}
          onFocus={() => select(line.id)}
          onNext={next}
          onSpeak={() => speak(line.id)}
        />
      </div>
      <div className="dub-row-side">
        <div className="dub-row-tools" data-open={open}>
          <IconButton
            label="Nghe câu"
            size="icon-sm"
            disabled={player.mode === "dub" && !hasVoice(line.id)}
            onClick={() => playLine(line.id)}
          >
            <Play />
          </IconButton>
          <IconButton
            label={hasVoice(line.id) ? "Đọc lại câu này" : "Tạo giọng"}
            keys="Ctrl Enter"
            size="icon-sm"
            disabled={busy || !canSpeak(line.id)}
            onClick={() => speak(line.id)}
          >
            <RefreshCw />
          </IconButton>
          <LineMenu line={line} onOpen={setOpen}>
            <Button variant="ghost" size="icon-sm" aria-label={`Thêm cho câu ${index + 1}`}>
              <MoreHorizontal />
            </Button>
          </LineMenu>
        </div>
        <LineStateMark state={state} />
      </div>
    </li>
  )
}

const STEPS: [stage: string, words: string][] = [
  ["open", "Mở video"],
  ["separate", "Tách giọng khỏi nền"],
  ["listen", "Ghi lời"],
  ["translate", "Dịch"],
  ["speak", "Tạo giọng"],
]

/** What happens to a new video before its first line is here. */
export function FirstSteps() {
  const { jobs } = useEditor()
  const job: Job | undefined = jobs.find(({ kind }) => kind === "prepare")
  if (!job || job.state === "failed") return null
  const stage = { download: "separate", sentences: "listen" }[job.stage] ?? job.stage
  const now = Math.max(
    0,
    STEPS.findIndex(([code]) => code === stage),
  )
  return (
    <ol className="dub-steps">
      {STEPS.map(([code, words], index) => (
        <li key={code} data-state={index < now ? "done" : index === now ? "now" : "later"}>
          <span className="grid size-5 place-items-center">
            {index < now && <Check className="size-4" />}
            {index === now && <Spinner className="size-4" />}
            {index > now && <i className="size-1.5 rounded-full bg-current opacity-50" />}
          </span>
          {words}
        </li>
      ))}
    </ol>
  )
}
