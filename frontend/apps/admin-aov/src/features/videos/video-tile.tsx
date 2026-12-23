import { useState, type ReactNode } from "react"
import { formatClock } from "@/lib/clock"
import "./video-tile.css"

/** A video in a wall of pictures: its still, its title and one line on what it is filed under. */
export function VideoTile({
  picture,
  spare,
  provider,
  seconds,
  title,
  faded,
  children,
}: {
  picture: string | null
  /** Drawn when the still is missing. */
  spare?: string
  /** Named where there is no still at all. */
  provider?: string
  seconds: number | null
  title: string
  /** The Wiki does not show it. */
  faded?: boolean
  children: ReactNode
}) {
  const [missing, setMissing] = useState(false)
  const still = missing && spare ? spare : picture
  return (
    <>
      <span className="vdt-picture" data-faded={faded || undefined}>
        {still ? (
          <img src={still} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setMissing(true)} />
        ) : (
          <span className="type-meta">{provider || "Video"}</span>
        )}
        {seconds ? <span className="vdt-clock">{formatClock(seconds)}</span> : null}
      </span>
      <span className="type-body vdt-title">{title}</span>
      <span className="type-meta vdt-subject">{children}</span>
    </>
  )
}
