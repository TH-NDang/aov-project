import type { ComponentProps } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { PlaceTitle } from "./place-trail"
import { RegionChips } from "./region-chips"
import "./region-head.css"

/**
 * The head of a list that is read by region: its name and the regions on one line. A phone shows the regions alone, edge
 * to edge, since its bar already says where the reader is.
 */
export function RegionHead({
  name,
  ...chips
}: { name: string } & Omit<ComponentProps<typeof RegionChips>, "className">) {
  const compact = usePageLayout() === "compact"
  if (!compact)
    return (
      <PlaceTitle name={name}>
        <RegionChips {...chips} />
      </PlaceTitle>
    )
  return (
    <header className="rh">
      <h1 className="sr-only">{name}</h1>
      <RegionChips {...chips} className="rh-chips" />
    </header>
  )
}
