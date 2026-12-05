import { useId, useState, type CSSProperties } from "react"
import { cutoutMatrix, plateLook, type PlateTeam } from "../lib/team-plate"
import "./team-plate.css"

/** Which way the plate's tip points: toward the other team, or nowhere for a team on its own. */
export type PlatePoint = "end" | "start" | "none"

/**
 * A team's logo on a plate of the team's own colour (ADR-050). The plate takes its size from `--aov-plate-size` (its
 * height) set by the place around it; its tip points `end` (to the right) or `start`, toward the opponent. A team
 * without a colour of its own gets no plate: callers keep showing the usual logo then, so check `plateLook` first. A
 * redrawn logo (`plateLogoUrl`) comes first and is always drawn in the ink.
 */
export function TeamPlate({
  team,
  name,
  point = "none",
  className,
}: {
  team: PlateTeam
  name: string
  point?: PlatePoint
  className?: string
}) {
  const look = plateLook(team)
  const [failed, setFailed] = useState<string[]>([])
  const filterId = `aov-plate-cut-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  if (!look) return null
  const source = [look.drawn, ...look.sources].find((url): url is string => !!url && !failed.includes(url))
  const logo = source && source === look.drawn ? "SOLID" : look.logo
  const cutout = logo === "CUTOUT" && source
  return (
    <span
      className={className ? `aov-plate ${className}` : "aov-plate"}
      data-point={point}
      data-ink={look.ink}
      style={{ "--aov-plate": look.color } as CSSProperties}
    >
      <span className="aov-plate-ground" aria-hidden="true" />
      {source ? (
        <img
          key={source}
          className="aov-plate-logo"
          data-logo={logo}
          src={source}
          alt={name}
          loading="lazy"
          decoding="async"
          style={cutout ? { filter: `url("#${filterId}")` } : undefined}
          onError={() => setFailed((list) => (list.includes(source) ? list : [...list, source]))}
        />
      ) : (
        <b className="aov-plate-initials" aria-label={name}>
          {initials(name)}
        </b>
      )}
      {cutout && (
        <svg className="aov-plate-defs" aria-hidden="true" focusable="false">
          <filter id={filterId} colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
            <feColorMatrix in="SourceGraphic" type="matrix" values={cutoutMatrix(look.color, look.ink)} />
            <feComposite in2="SourceGraphic" operator="in" result="open" />
            <feFlood floodColor={look.ink === "white" ? "#ffffff" : "#121212"} />
            <feComposite in2="open" operator="in" />
          </filter>
        </svg>
      )}
    </span>
  )
}

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const letters = words.length > 1 ? words.map((word) => word[0]).join("") : (words[0] ?? "?")
  return letters.slice(0, 3).toLocaleUpperCase()
}
