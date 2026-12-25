import type { ComponentProps, ReactNode } from "react"
import { UserRound } from "lucide-react"
import { Link } from "react-router"
import "./hero-line.css"

/** The face of a hero in a list or a head, or a plain figure where the Wiki has none. */
export function HeroFace({ url }: { url?: string | null }) {
  return <span className="hln-face">{url ? <img src={url} alt="" loading="lazy" /> : <UserRound aria-hidden />}</span>
}

/** One hero of a list, opened by pressing anywhere on its line; `children` stand at the end. */
export function HeroLine({
  faceUrl,
  name,
  note,
  current,
  children,
  ...link
}: Omit<ComponentProps<typeof Link>, "className" | "aria-current"> & {
  faceUrl?: string | null
  name: string
  note?: ReactNode
  current: boolean
}) {
  return (
    <Link {...link} aria-current={current ? "page" : undefined} className="hln-hero">
      <HeroFace url={faceUrl} />
      <span className="hln-name">
        <span className="type-label block truncate">{name}</span>
        {note && <span className="type-meta block truncate">{note}</span>}
      </span>
      {children}
    </Link>
  )
}
