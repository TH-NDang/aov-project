import { useEffect, useRef, useState } from "react"
import { ChevronLeft, MoreVertical, Play, RefreshCw } from "lucide-react"
import { useNavigate } from "react-router"
import { Button } from "@aov/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  PublicDrawer,
  PublicDrawerContent,
} from "@aov/ui/components/public-overlay"
import { changeDub, writeLine } from "@/model/edits"
import { dubOf, LANG_NAMES, LANG_TAGS, type Line } from "@/model/project"
import { clock } from "@/model/words"
import { SettingsDialog } from "@/settings/settings-dialog"
import { ExportDialog } from "./export-dialog"
import { LanguageTabs } from "./language-tabs"
import { LineDetails } from "./line-details"
import { LineMenu } from "./line-menu"
import { LineStateMark } from "./line-state-mark"
import { LineText } from "./line-text"
import { FirstSteps } from "./script-pane"
import { Stage } from "./stage"
import { Timeline } from "./timeline"
import { UnsureNote, UnsureWords } from "./unsure-words"
import { useEditor } from "./use-editor"
import { VideoVoice } from "./video-voice"
import { VideoWords } from "./video-words"
import { WorkStrip } from "./work-strip"
import "./phone-editor.css"

/**
 * On a phone the picture stays on top, the script runs under it, and the work to do lies under the thumb. A first tap on
 * a line goes there, a second one opens it for writing.
 */
export function PhoneEditor() {
  const { project, line } = useEditor()
  const [writing, setWriting] = useState(false)
  return (
    <div className="dub-editor-phone">
      <PhoneBar />
      <div>
        <Stage compact />
        {project.lines.length > 0 && <Timeline compact />}
        <div className="dub-phone-langs">
          <LanguageTabs />
        </div>
      </div>
      {project.lines.length > 0 ? <PhoneLines onWrite={() => setWriting(true)} /> : <FirstSteps />}
      <WorkStrip />
      <PublicDrawer open={writing && Boolean(line)} onOpenChange={setWriting}>
        <PublicDrawerContent className="dub-phone-sheet" title="Sửa câu" aria-describedby={undefined}>
          {line && <PhoneLine line={line} />}
        </PublicDrawerContent>
      </PublicDrawer>
    </div>
  )
}

function PhoneBar() {
  const { project, undo, redo } = useEditor()
  const navigate = useNavigate()
  const [open, setOpen] = useState<"settings" | "export" | null>(null)
  const close = () => setOpen(null)
  return (
    <header className="dub-phone-bar">
      <Button variant="ghost" size="icon" aria-label="Danh sách video" onClick={() => void navigate("/")}>
        <ChevronLeft />
      </Button>
      <h1 className="truncate text-sm font-semibold">{project.name}</h1>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Thêm">
            <MoreVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-40" drawerTitle={project.name}>
          <DropdownMenuItem disabled={!undo} onSelect={() => undo?.()}>
            Hoàn tác
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!redo} onSelect={() => redo?.()}>
            Làm lại
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setOpen("settings")}>Cài đặt</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Button size="sm" onClick={() => setOpen("export")} disabled={project.lines.length === 0}>
        Xuất
      </Button>
      <SettingsDialog open={open === "settings"} onClose={close}>
        <VideoVoice />
        <VideoWords onAsked={close} />
      </SettingsDialog>
      <ExportDialog open={open === "export"} onClose={close} />
    </header>
  )
}

function PhoneLines({ onWrite }: { onWrite: () => void }) {
  const { project, lang, line: current, states, select, playLine, hasVoice, player } = useEditor()
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [current?.id])
  return (
    <ol ref={list} className="dub-script-lines">
      {project.lines.map((line, index) => {
        const chosen = line.id === current?.id
        const { text } = dubOf(project, lang, line.id)
        return (
          <li key={line.id} className="dub-row" data-line={line.id} aria-current={chosen}>
            <span className="dub-row-time">{clock(line.start)}</span>
            <button type="button" className="dub-phone-line" onClick={() => (chosen ? onWrite() : select(line.id))}>
              <span className="dub-row-original">{line.text}</span>
              <UnsureNote line={line} />
              {text && (
                <span className="dub-row-dub" lang={LANG_TAGS[lang]}>
                  {text}
                </span>
              )}
            </button>
            <div className="dub-row-tools">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Nghe câu ${index + 1}`}
                disabled={player.mode === "dub" && !hasVoice(line.id)}
                onClick={() => playLine(line.id)}
              >
                <Play />
              </Button>
            </div>
            <LineStateMark state={states[index]!} />
          </li>
        )
      })}
    </ol>
  )
}

function PhoneLine({ line }: { line: Line }) {
  const { project, lang, states, change, speak, canSpeak, playLine, hasVoice } = useEditor()
  const index = project.lines.findIndex(({ id }) => id === line.id)
  const state = states[index]
  const busy = state?.kind === "making" || state?.kind === "waiting"
  return (
    <div className="flex min-h-0 flex-col">
      <div className="grid gap-2 px-4 pt-2">
        <LineText
          className="dub-row-original"
          field="original"
          lang={LANG_TAGS[project.spoken]}
          label="Lời gốc"
          placeholder="Lời gốc"
          value={line.text}
          onSave={(text) => change(writeLine(project, line.id, text))}
        />
        <UnsureWords line={line} />
        <LineText
          className="dub-row-dub"
          field="dub"
          lang={LANG_TAGS[lang]}
          label={LANG_NAMES[lang]}
          placeholder={LANG_NAMES[lang]}
          value={dubOf(project, lang, line.id).text ?? ""}
          onSave={(text) => change(changeDub(project, lang, line.id, { text }))}
        />
      </div>
      <LineDetails />
      <div className="flex items-center gap-2 border-t px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <Button className="flex-1" disabled={busy || !canSpeak(line.id)} onClick={() => speak(line.id)}>
          <RefreshCw /> {busy ? "Đang tạo" : hasVoice(line.id) ? "Tạo giọng khác" : "Tạo giọng"}
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Nghe câu"
          disabled={!hasVoice(line.id)}
          onClick={() => playLine(line.id)}
        >
          <Play />
        </Button>
        <LineMenu line={line}>
          <Button variant="outline" size="icon" aria-label="Thêm cho câu">
            <MoreVertical />
          </Button>
        </LineMenu>
      </div>
    </div>
  )
}
