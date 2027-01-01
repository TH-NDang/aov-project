import { useState } from "react"
import { ChevronLeft, Keyboard, ReceiptText, Redo2, Settings2, Undo2 } from "lucide-react"
import { useNavigate } from "react-router"
import { Button } from "@aov/ui/components/button"
import { changeProject } from "@/model/edits"
import { IconButton } from "@/lib/tip"
import { SettingsDialog } from "@/settings/settings-dialog"
import { VideoSummary } from "@/summary/summary-dialog"
import { ExportDialog } from "./export-dialog"
import { KeysDialog } from "./keys-dialog"
import { LanguageTabs } from "./language-tabs"
import { useEditor } from "./use-editor"
import { VideoWords } from "./video-words"
import "./editor-bar.css"

export function EditorBar() {
  const { project, change, undo, redo } = useEditor()
  const navigate = useNavigate()
  const [open, setOpen] = useState<"settings" | "keys" | "summary" | "export" | null>(null)
  const close = () => setOpen(null)
  return (
    <header className="dub-bar">
      <div className="flex min-w-0 items-center gap-1">
        <IconButton label="Danh sách video" onClick={() => void navigate("/")}>
          <ChevronLeft />
        </IconButton>
        <input
          key={project.name}
          className="dub-bar-title"
          aria-label="Tên video"
          defaultValue={project.name}
          maxLength={200}
          onKeyDown={(event) => {
            if (event.key === "Escape") event.currentTarget.value = project.name
            if (event.key === "Escape" || event.key === "Enter") event.currentTarget.blur()
          }}
          onBlur={(event) => {
            const name = event.target.value.trim()
            if (name && name !== project.name) change(changeProject(project, { name }))
            else event.target.value = project.name
          }}
        />
      </div>
      <LanguageTabs />
      <div className="flex items-center justify-end gap-1">
        <IconButton label="Hoàn tác" keys="Ctrl Z" disabled={!undo} onClick={() => undo?.()}>
          <Undo2 />
        </IconButton>
        <IconButton label="Làm lại" keys="Ctrl Y" disabled={!redo} onClick={() => redo?.()}>
          <Redo2 />
        </IconButton>
        <IconButton label="Phím tắt" onClick={() => setOpen("keys")}>
          <Keyboard />
        </IconButton>
        <IconButton label="Tổng kết" onClick={() => setOpen("summary")}>
          <ReceiptText />
        </IconButton>
        <IconButton label="Cài đặt" onClick={() => setOpen("settings")}>
          <Settings2 />
        </IconButton>
        <Button className="ml-2" onClick={() => setOpen("export")} disabled={project.lines.length === 0}>
          Xuất
        </Button>
      </div>
      <SettingsDialog open={open === "settings"} onClose={close}>
        <VideoWords onAsked={close} />
      </SettingsDialog>
      {open === "summary" && <VideoSummary project={project} onClose={close} />}
      <KeysDialog open={open === "keys"} onClose={close} />
      <ExportDialog open={open === "export"} onClose={close} />
    </header>
  )
}
