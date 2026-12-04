import type { ReactNode } from "react"
import { CalendarDays } from "lucide-react"
import type { CommunityProfile } from "@aov/community-contracts"
import { AvatarFallback } from "@aov/ui/components/avatar"
import { CircuitMark } from "@aov/ui/components/circuit-mark"
import { circuitMarkOf, type CircuitMarkId } from "@aov/ui/lib/circuit-marks"
import { cn } from "@aov/ui/lib/utils"
import { ThemedAvatarImage, ThemedLogoImg } from "./themed-logo-img"

/**
 * A circuit's mark where Admin used to show its logo, in Admin's colours: the text's, and the accent for the second
 * part of a two-colour mark. The tile is sized by `className`; the uploaded logo is still what the page editor edits.
 */
export function CircuitMarkTile({
  mark,
  label,
  className,
}: {
  mark: CircuitMarkId
  /** Read out for the tile; without it the name beside the tile says whose mark it is. */
  label?: string
  className?: string
}) {
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        "grid shrink-0 place-items-center bg-card text-foreground [--circuit-mark-secondary:var(--primary)] [&>svg]:size-[70%]",
        className,
      )}
    >
      <CircuitMark mark={mark} size="100%" />
    </span>
  )
}

/** What the Avatar of a page shows: a circuit's mark, or the page's logo with `fallback` while it has none. */
export function PageAvatarContent({
  page,
  fallback,
}: {
  page?: Pick<CommunityProfile, "kind" | "code" | "content"> | null
  fallback: ReactNode
}) {
  const mark = page?.kind === "CIRCUIT" ? circuitMarkOf(page.code) : undefined
  if (mark) return <CircuitMarkTile mark={mark} className="size-full" />
  return (
    <>
      <ThemedAvatarImage url={page?.content?.avatarUrl} />
      <AvatarFallback className="rounded-lg">{fallback}</AvatarFallback>
    </>
  )
}

/** A season's picture in a list of seasons: its circuit's mark where one is drawn, otherwise its own logo. */
export function SeasonTile({
  mark,
  url,
  darkUrl,
}: {
  mark?: CircuitMarkId
  url?: string | null
  darkUrl?: string | null
}) {
  if (mark) return <CircuitMarkTile mark={mark} className="size-12 rounded-lg border" />
  return (
    <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
      <ThemedLogoImg
        url={url}
        darkUrl={darkUrl}
        className="size-full object-contain"
        fallback={<CalendarDays className="size-5 text-muted-foreground" />}
      />
    </span>
  )
}
