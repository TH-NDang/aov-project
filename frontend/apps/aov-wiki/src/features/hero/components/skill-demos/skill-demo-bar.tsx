import type { CSSProperties, ReactNode } from "react"
import { useWikiText } from "../../../../context/wiki-context"
import { filmLength, type DemoChapter } from "../../model/skill-demo"
import type { DemoPlayer } from "./use-demo-player"
import "./skill-demo-bar.css"

export interface DemoChapterFace {
  label: string
  icon: ReactNode
}

/**
 * The whole film as one bar: a stretch for each ability with its picture on it, cut where a new situation starts.
 * Pressing a picture plays that ability; pressing or dragging along the bar goes to that second.
 */
export function DemoBar({
  chapters,
  faces,
  player,
}: {
  chapters: readonly DemoChapter[]
  faces: readonly DemoChapterFace[]
  player: DemoPlayer
}) {
  const text = useWikiText()
  const total = filmLength(chapters)
  const current = chapters[player.chapter]
  const now = (current?.start ?? 0) + player.time
  return (
    <div className="wiki-demo-bar" style={{ "--demo-total": total } as CSSProperties}>
      <div
        className="wiki-demo-faces"
        style={{ gridTemplateColumns: chapters.map(({ length }) => `${length}fr`).join(" ") }}
      >
        {chapters.map((chapter, at) => (
          <button
            type="button"
            key={chapter.key}
            aria-current={at === player.chapter ? "true" : undefined}
            onClick={() => player.go(at, 0)}
          >
            <span className="wiki-demo-face-icon">{faces[at]?.icon}</span>
            <span>{faces[at]?.label}</span>
          </button>
        ))}
      </div>
      <div className="wiki-demo-track">
        {chapters.map((chapter, at) =>
          chapter.cases.map((shown, position) => (
            <i
              key={`${chapter.key}-${position}`}
              data-current={at === player.chapter ? "" : undefined}
              data-first={position === 0 ? "" : undefined}
              style={
                {
                  "--demo-from": chapter.start + shown.at,
                  "--demo-span": shown.until - shown.at,
                } as CSSProperties
              }
            />
          )),
        )}
        <b aria-hidden="true" />
        <input
          type="range"
          min={0}
          max={Math.floor(total * 10) / 10}
          step={0.1}
          value={now.toFixed(1)}
          aria-label={text("Tua", "Seek")}
          aria-valuetext={[
            faces[player.chapter]?.label,
            current?.cases[player.shown]?.name,
            `${Math.floor(now)}/${Math.round(total)} ${text("giây", "seconds")}`,
          ]
            .filter(Boolean)
            .join(" · ")}
          onChange={(event) => player.seekFilm(Number(event.target.value))}
        />
      </div>
    </div>
  )
}
