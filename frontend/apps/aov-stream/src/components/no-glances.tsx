import type { ReactNode } from "react"
import { MatchGlanceProvider } from "./match-glance"
import { NameGlanceProvider } from "./name-glance"

/** Names and match lines that lead straight to their page, inside a sheet: a glance would open a second sheet over it. */
export function NoGlances({ children }: { children: ReactNode }) {
  return (
    <NameGlanceProvider value={null}>
      <MatchGlanceProvider value={null}>{children}</MatchGlanceProvider>
    </NameGlanceProvider>
  )
}
