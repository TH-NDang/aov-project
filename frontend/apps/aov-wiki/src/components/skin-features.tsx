import { useQuery } from "@tanstack/react-query"
import { SkinFeatureIcon } from "@aov/ui/components/skin-feature-icon"
import { SKIN_FEATURE_KINDS, type SkinFeatureKind } from "@aov/ui/lib/skin-features"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import { heroSkinFeaturesQuery } from "../lib/hero-api"
import { skinFeatureReading } from "../lib/skin-feature-reading"

const KNOWN = new Set<string>(SKIN_FEATURE_KINDS)

/** The glyph the Wiki draws for a line, or none for a heading or a kind this build does not know yet. */
function glyph(kind?: string): SkinFeatureKind | null {
  const name = kind?.toLowerCase()
  return name && KNOWN.has(name) ? (name as SkinFeatureKind) : null
}

/**
 * What the skin's panel lists in the game, line by line with the game's glyph in front: skill effects, sounds, voice,
 * scene, recall, frame. A skin with almost no effects, one the game shows without a panel and one not recorded yet each
 * say so, so a reader never has to guess what an empty place means.
 */
export function SkinFeatureLines({
  heroId,
  skinKey,
  label,
}: {
  heroId: string
  skinKey: string
  /** The heading over the list, in the page's language. */
  label: string
}) {
  const { region } = useWikiContext()
  const text = useWikiText()
  const { data } = useQuery(heroSkinFeaturesQuery(heroId, region))
  if (!data) return null

  const reading = skinFeatureReading(data, skinKey)
  const absence = {
    "almost-none": text("Gần như không có hiệu ứng", "Almost no effects"),
    none: text("Không có hiệu ứng", "No effects"),
    unrecorded: text("Chưa ghi nhận", "Not recorded yet"),
  }
  return (
    <section className="wiki-skin-features" aria-label={label}>
      <h3>{label}</h3>
      {reading.state === "listed" ? (
        <ul>
          {reading.lines.map((line, index) => {
            const kind = glyph(line.kind)
            return (
              <li key={index} className={line.kind ? undefined : "wiki-skin-feature-heading"}>
                {kind ? <SkinFeatureIcon kind={kind} size={18} /> : <span aria-hidden="true" />}
                <span>{line.text}</span>
              </li>
            )
          })}
        </ul>
      ) : (
        <p>{absence[reading.state]}</p>
      )}
    </section>
  )
}
