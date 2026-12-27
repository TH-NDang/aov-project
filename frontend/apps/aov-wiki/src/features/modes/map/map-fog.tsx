import { useEffect, useRef, useState } from "react"
import type { Viewer } from "@aov/ui/lib/map-sight"
import { useWikiText } from "../../../context/wiki-context"
import { VIEWERS } from "./map-formation"
import { useDismiss } from "./use-dismiss"
import "./map-fog.css"

const NAMES: Record<Viewer, readonly [string, string]> = {
  BLUE: ["Phe xanh", "Blue side"],
  RED: ["Phe đỏ", "Red side"],
  BOTH: ["Cả hai phe", "Both sides"],
}

/** How long the pointer rests on the cloud before the choices open, and is away before they close, in milliseconds. */
const OPENS = 60
const CLOSES = 240

export function CloudMark() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" aria-hidden="true">
      <path
        d="M7.2 15.5a3.7 3.7 0 0 1-.3-7.4 5.2 5.2 0 0 1 10-.9 4.2 4.2 0 0 1-.4 8.3ZM5 19h9M17 19h2"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/**
 * The cloud that lays the dark over the map, and beside it through whose eyes the map is seen: a pointer that rests on
 * it opens the choices. A press turns the fog on as it was last, or off; where nothing hovers it opens the choices as
 * well, and they stay until a press elsewhere.
 */
export function FogButton({ fog, onFog }: { fog: Viewer | null; onFog: (fog: Viewer | null) => void }) {
  const text = useWikiText()
  const [open, setOpen] = useState(false)
  const [last, setLast] = useState<Viewer>(fog ?? "BOTH")
  const wait = useRef(0)
  const soon = (next: boolean) => {
    window.clearTimeout(wait.current)
    wait.current = window.setTimeout(() => setOpen(next), next ? OPENS : CLOSES)
  }
  useEffect(() => () => window.clearTimeout(wait.current), [])
  useDismiss(open, ".wiki-map-fog", () => setOpen(false))
  const see = (viewer: Viewer) => {
    setLast(viewer)
    onFog(viewer)
  }
  const name = text("Sương mù", "Fog of war")
  return (
    <div
      className="wiki-map-fog"
      onPointerEnter={({ pointerType }) => pointerType === "mouse" && soon(true)}
      onPointerLeave={({ pointerType }) => pointerType === "mouse" && soon(false)}
    >
      <button
        type="button"
        className="wiki-map-fog-cloud"
        data-viewer={fog ?? undefined}
        aria-label={fog ? `${name}, ${text(...NAMES[fog])}` : name}
        aria-pressed={!!fog}
        aria-expanded={open}
        onClick={() => {
          window.clearTimeout(wait.current)
          const off = !!fog && open
          if (off) onFog(null)
          else if (!fog) see(last)
          setOpen(!off)
        }}
      >
        <CloudMark />
      </button>
      {open && (
        <div className="wiki-map-fog-choices" role="group" aria-label={text("Vùng sáng của", "Seen by")}>
          <p>{text("Vùng sáng của", "Seen by")}</p>
          {VIEWERS.map((viewer) => (
            <button
              type="button"
              key={viewer}
              data-viewer={viewer}
              aria-pressed={fog === viewer}
              onClick={() => (fog === viewer ? onFog(null) : see(viewer))}
            >
              {text(...NAMES[viewer])}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
