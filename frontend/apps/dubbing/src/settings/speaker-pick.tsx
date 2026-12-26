import { useEffect, useRef } from "react"
import { speakerUrl } from "@/api/dubbing-api"
import { SPEAKERS, type SpeakerId } from "@/model/project"
import "./pick.css"

/** The ready voices of Vietnamese. Each says hello when it is pressed. */
export function SpeakerPick({ value, onChange }: { value: SpeakerId; onChange: (speaker: SpeakerId) => void }) {
  const sound = useRef<HTMLAudioElement>(null)
  useEffect(() => () => sound.current?.pause(), [])

  function hear(speaker: SpeakerId) {
    sound.current ??= new Audio()
    sound.current.src = speakerUrl(speaker)
    // Pressed again before it has begun, the one before gives way.
    sound.current.play().catch(() => {})
  }

  return (
    <div role="radiogroup" aria-label="Giọng tiếng Việt, bấm để nghe" className="grid grid-cols-3 gap-2">
      {SPEAKERS.map(([id, name, who]) => (
        <label key={id} className="dub-pick dub-pick-wide dub-pick-small">
          <input
            type="radio"
            name="speaker"
            className="sr-only"
            checked={value === id}
            onChange={() => onChange(id)}
            onClick={() => hear(id)}
          />
          {name}
          <span>{who}</span>
        </label>
      ))}
    </div>
  )
}
