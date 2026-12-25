import { useQuery } from "@tanstack/react-query"
import { SkinFeatureIcon } from "@aov/ui/components/skin-feature-icon"
import { SKIN_FEATURE_KINDS, type SkinFeatureKind } from "@aov/ui/lib/skin-features"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import { heroSkinFeaturesQuery } from "../lib/hero-api"
import { skinFeatureReading } from "../lib/skin-feature-reading"
import { TranslatedMark } from "./skin-name-mark"

const KNOWN = new Set<string>(SKIN_FEATURE_KINDS)

/** The glyph the Wiki draws for a line, or none for a heading or a kind this build does not know yet. */
function glyph(kind?: string): SkinFeatureKind | null {
  const name = kind?.toLowerCase()
  return name && KNOWN.has(name) ? (name as SkinFeatureKind) : null
}

/**
 * What the skin's panel lists in the game, line by line with the game's glyph in front: skill effects, sounds, voice,
 * scene, recall, frame. A skin with almost no effects says so above its lines. One the game shows without a panel says
 * so, and so does one not recorded yet, so a reader never has to guess what an empty place means. Lines the Wiki
 * translated itself carry one mark after the heading, which gives the game's words.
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
  return (
    <section className="wiki-skin-features" aria-label={label}>
      <h3>
        {label}
        {reading.state === "listed" && reading.translatedFrom.length > 0 && (
          <TranslatedMark
            title={text("Hiệu ứng do Wiki tự dịch", "Effects translated by the Wiki")}
            line={text("Có thể sai. Chữ gốc trong game:", "They may be wrong. The game's words:")}
            originals={reading.translatedFrom}
          />
        )}
      </h3>
      {reading.state === "listed" && reading.almostNone && (
        <p>{text("Gần như không có hiệu ứng", "Almost no effects")}</p>
      )}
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
        <p>
          {reading.state === "none"
            ? text("Không có hiệu ứng", "No effects")
            : text("Chưa ghi nhận", "Not recorded yet")}
        </p>
      )}
    </section>
  )
}
