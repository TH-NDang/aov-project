import { Play } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { changeDub, retime } from "@/model/edits"
import { EASY, slot } from "@/model/fit"
import { dubOf, LANG_TAGS, MOODS, type Line } from "@/model/project"
import { voiceKey } from "@/model/voices"
import { clock, readTime } from "@/model/words"
import { voiceName } from "@/settings/voices"
import { TakeWave } from "./take-wave"
import { useEditor } from "./use-editor"
import "./line-details.css"

const seconds = (value: number) => value.toLocaleString("vi", { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** The line in hand: how it is said, the takes there are of it, its other wording, and its time. */
export function LineDetails() {
  const { line } = useEditor()
  if (!line) return null
  return (
    <section className="dub-details" aria-label="Câu đang chọn">
      <Mood line={line} />
      <Takes line={line} />
      <OtherWording line={line} />
      <Time line={line} />
    </section>
  )
}

function Mood({ line }: { line: Line }) {
  const { project, lang, change } = useEditor()
  const mood = dubOf(project, lang, line.id).mood ?? "clear"
  return (
    <div>
      <h3 id="dub-mood">Cách nói</h3>
      <div className="dub-moods" role="radiogroup" aria-labelledby="dub-mood">
        {MOODS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mood === value}
            onClick={() => mood !== value && change(changeDub(project, lang, line.id, { mood: value }))}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

function Takes({ line }: { line: Line }) {
  const { project, lang, versions, pickTake, playLine, player } = useEditor()
  const dub = dubOf(project, lang, line.id)
  const takes = dub.takes ?? []
  if (takes.length === 0) return null
  const longest = Math.max(...takes.map((take) => take.duration))
  const index = project.lines.findIndex(({ id }) => id === line.id)
  const room = slot(project.lines, index, project.duration)
  const named = versions.length > 1
  return (
    <div>
      <h3 id="dub-takes">Các lần đọc câu này</h3>
      <div className="dub-takes" data-named={named} role="radiogroup" aria-labelledby="dub-takes">
        {takes.map((take, number) => (
          <button
            key={take.id}
            type="button"
            className="dub-take"
            role="radio"
            aria-checked={take.id === dub.take}
            aria-label={`Lần ${number + 1}, ${voiceName(voiceKey(take, lang))}, ${seconds(take.duration)} giây`}
            onClick={() => {
              player.setMode("dub")
              if (take.id !== dub.take) pickTake(line.id, take.id)
              // The player learns of the new choice when the page is drawn again.
              requestAnimationFrame(() => playLine(line.id))
            }}
          >
            <Play className="size-3.5 fill-current" />
            {named && <span className="truncate">{voiceName(voiceKey(take, lang))}</span>}
            <TakeWave peaks={take.peaks} share={take.duration / longest} />
            <span className="tabular-nums" data-long={take.duration / room > EASY}>
              {seconds(take.duration)} giây
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

function OtherWording({ line }: { line: Line }) {
  const { project, lang, change } = useEditor()
  const { text = "", other } = dubOf(project, lang, line.id)
  if (!other || other === text) return null
  return (
    <div>
      <h3>{other.length < text.length ? "Câu ngắn hơn" : "Câu dài hơn"}</h3>
      <div className="flex items-start justify-between gap-4">
        <p className="text-sm" lang={LANG_TAGS[lang]}>
          {other}
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => change(changeDub(project, lang, line.id, { text: other, other: text }))}
        >
          Dùng
        </Button>
      </div>
    </div>
  )
}

function Time({ line }: { line: Line }) {
  const { project, change } = useEditor()
  return (
    <div className="flex items-center justify-between gap-4">
      <h3 className="mb-0!">Thời gian</h3>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <TimeField
          label="Bắt đầu"
          value={line.start}
          onSave={(start) => change(retime(project, line.id, start, line.end))}
        />
        đến
        <TimeField
          label="Kết thúc"
          value={line.end}
          onSave={(end) => change(retime(project, line.id, line.start, end))}
        />
      </div>
    </div>
  )
}

function TimeField({ label, value, onSave }: { label: string; value: number; onSave: (seconds: number) => void }) {
  const shown = clock(value, true)
  return (
    <input
      key={shown}
      className="dub-time-field text-foreground"
      aria-label={label}
      inputMode="decimal"
      defaultValue={shown}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.currentTarget.value = shown
        if (event.key === "Escape" || event.key === "Enter") event.currentTarget.blur()
      }}
      onBlur={(event) => {
        const next = readTime(event.target.value)
        if (next !== null && Math.abs(next - value) >= 0.05) onSave(next)
        event.target.value = shown
      }}
    />
  )
}
