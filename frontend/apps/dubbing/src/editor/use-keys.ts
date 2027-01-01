import { useEffect, useRef } from "react"
import type { Editor } from "./use-editor"

/** The keys of the editor, as the help lists them. A text field keeps the keys it needs. */
export const KEYS: [keys: string, what: string][] = [
  ["Space", "Phát, dừng"],
  ["↑ ↓", "Câu trước, câu sau"],
  ["← →", "Lùi, tới 1 giây"],
  ["Enter", "Sửa câu đang chọn"],
  ["Ctrl Enter", "Tạo giọng cho câu"],
  ["G", "Đổi giữa bản lồng và gốc"],
  ["S", "Tách câu ở chỗ đang phát"],
  ["M", "Gộp với câu sau"],
  ["Delete", "Xóa câu"],
  ["Ctrl Z", "Hoàn tác"],
  ["Ctrl Y", "Làm lại"],
]

const isField = (target: EventTarget | null) =>
  target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && target.type !== "range")

/** A field whose words are as they were kept: undoing in it would do nothing, so the editor takes the key. */
const isUntouched = (target: EventTarget | null) =>
  target instanceof HTMLTextAreaElement && target.dataset.kept === target.value

export function useKeys(editor: Editor) {
  const latest = useRef(editor)
  useEffect(() => {
    latest.current = editor
  })
  useEffect(() => {
    // A control reached with Tab answers to Space and Enter itself. One that was clicked is done with: the keys go on
    // working for the video, so clicking a line and pressing Space plays it.
    let tabbed = false
    const point = () => void (tabbed = false)
    function press(event: KeyboardEvent) {
      if (event.key === "Tab") tabbed = true
      const { player, line, undo, redo, step, speak, split, merge, remove, canSpeak } = latest.current
      const { key, target } = event
      const ctrl = event.ctrlKey || event.metaKey
      // A menu or a dialog has the keyboard to itself.
      if (document.querySelector('[role="dialog"], [role="menu"]')) return
      const act = (does: () => void) => {
        event.preventDefault()
        event.stopPropagation()
        does()
      }
      if (ctrl && !event.altKey && (!isField(target) || isUntouched(target))) {
        const letter = key.toLowerCase()
        if (letter === "z") return act(() => (event.shiftKey ? redo : undo)?.())
        if (letter === "y") return act(() => redo?.())
      }
      if (isField(target) || event.altKey) return
      if (ctrl) {
        if (key === "Enter" && line && canSpeak(line.id)) act(() => speak(line.id))
        return
      }
      const control = target instanceof HTMLElement && target.closest<HTMLElement>("button, a, input, [role=slider]")
      if (control && !tabbed) control.blur()
      const onControl = control && tabbed
      if (key === " " && !onControl) return act(() => player.toggle())
      if (key === "Enter" && !onControl && line) {
        return act(() => document.querySelector<HTMLElement>(`[data-line="${line.id}"] [data-field="dub"]`)?.focus())
      }
      if (key === "ArrowUp" || key === "ArrowDown") return act(() => step(key === "ArrowUp" ? -1 : 1))
      if ((key === "ArrowLeft" || key === "ArrowRight") && !onControl) {
        return act(() => player.seek(player.time + (key === "ArrowLeft" ? -1 : 1)))
      }
      if (key === "g") return act(() => player.setMode(player.mode === "dub" ? "original" : "dub"))
      if (!line) return
      if (key === "s") return act(() => split(line.id))
      if (key === "m") return act(() => merge(line.id))
      if (key === "Delete") return act(() => remove(line.id))
    }
    // Before the controls themselves: a menu button that was clicked would open again on Space.
    window.addEventListener("keydown", press, true)
    window.addEventListener("pointerdown", point, true)
    return () => {
      window.removeEventListener("keydown", press, true)
      window.removeEventListener("pointerdown", point, true)
    }
  }, [])
}
