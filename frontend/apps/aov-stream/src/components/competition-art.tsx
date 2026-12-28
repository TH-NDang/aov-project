import { competitionMarkOf, type EventArtContent } from "../lib/event-mark"
import { StreamCircuitMark } from "./stream-circuit-mark"
import { ThemedLogo } from "./themed-logo"

/**
 * A competition's picture beside its name, without a plate: the mark drawn for it or for its circuit, which stands
 * for every season of the circuit, otherwise its logo in the version for the theme. `className` sizes either.
 */
export function CompetitionArt({ content, className }: { content: EventArtContent; className?: string }) {
  const { tournament } = content
  const mark = competitionMarkOf(content)
  if (mark) return <StreamCircuitMark mark={mark} className={className} />
  return <ThemedLogo src={tournament.logoUrl} darkSrc={tournament.logoDarkUrl} drawn={128} className={className} />
}
