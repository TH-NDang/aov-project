import { useWikiText } from "../../../context/wiki-context"
import type { Word } from "./relief/camera-gestures"
import "./map-word.css"

/** One line over the foot of the board, right after the reader tried what the map does with another key or finger. */
export function MapWord({ word }: { word: Word | null }) {
  const text = useWikiText()
  const lines: Record<Word, string> = {
    zoom: text("Giữ Ctrl và cuộn để phóng to", "Hold Ctrl and scroll to zoom"),
    turn: text("Giữ Ctrl và kéo để xoay", "Hold Ctrl and drag to turn"),
    twist: text("Vặn hai ngón để xoay", "Twist two fingers to turn"),
  }
  return Object.entries(lines).map(([kind, line]) => (
    <p key={kind} className="wiki-map-word" data-shown={word === kind || undefined} aria-hidden="true">
      {line}
    </p>
  ))
}
