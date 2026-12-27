import { useEffect } from "react"
import { Link, useParams } from "react-router"
import { Button } from "@aov/ui/components/button"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { ApiError } from "@/lib/api"
import type { Project } from "@/model/project"
import { failure } from "@/model/words"
import { EditorBar } from "./editor-bar"
import { LineDetails } from "./line-details"
import { NewVoice } from "./new-voice"
import { PhoneEditor } from "./phone-editor"
import { ScriptPane } from "./script-pane"
import { Stage } from "./stage"
import { Timeline } from "./timeline"
import { EditorContext, useEditorState } from "./use-editor"
import { useKeys } from "./use-keys"
import { VoiceSection } from "./voice-list"
import { useProject, type Editing } from "./use-project"
import "./editor-page.css"

export function EditorPage() {
  const { id = "" } = useParams()
  const editing = useProject(id)
  const { project, error } = editing
  useEffect(() => {
    if (project) document.title = `${project.name}, lồng tiếng`
    return () => void (document.title = "Lồng tiếng")
  }, [project])
  if (project) return <Editor key={id} editing={{ ...editing, project }} />
  if (!error) return null
  return (
    <div className="grid min-h-dvh place-content-center justify-items-center gap-4 p-6 text-center">
      <p>{failure(error instanceof ApiError ? error.code : "")}</p>
      <Button asChild variant="outline">
        <Link to="/">Về danh sách</Link>
      </Button>
    </div>
  )
}

function Editor({ editing }: { editing: Editing & { project: Project } }) {
  const editor = useEditorState(editing)
  const { project } = editing
  const layout = usePageLayout()
  useKeys(editor)
  return (
    <EditorContext value={editor}>
      {layout === "compact" ? (
        <PhoneEditor />
      ) : (
        <div className="dub-editor">
          <EditorBar />
          <main className="dub-editor-work">
            <div className="dub-editor-left">
              <Stage />
              <div className="dub-editor-side">
                {project.lines.length > 0 && <VoiceSection />}
                <LineDetails />
              </div>
            </div>
            <ScriptPane />
          </main>
          <Timeline />
        </div>
      )}
      {editor.addingVoice && <NewVoice onClose={() => editor.setAddingVoice(false)} />}
    </EditorContext>
  )
}
