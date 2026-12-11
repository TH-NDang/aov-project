import { useMemo, type CSSProperties } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { CatalogShowcase } from "../../components/catalog-showcase"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import type { BattlePass } from "../../lib/battle-pass"
import type { SkinEntry } from "../../lib/skin-api"
import { sizedImageSources } from "../../lib/sized-image"
import "./pass-showcase.css"

/** How many reward portraits stand in the fan on wide screens, and on phones. */
const FAN = { wide: 9, compact: 5 }

/**
 * The head of the battle pass page: the reward skins of the newest passes as a fan of tall cards, newest in front,
 * over a wash of the newest pass's splash art, like the rewards laid out on the pass's own screen.
 */
export function PassShowcase({ passes }: { passes?: readonly BattlePass<SkinEntry>[] }) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const wide = usePageLayout() === "wide"
  const cards = useMemo(
    () =>
      (passes ?? [])
        .flatMap((pass) => pass.skins)
        .filter((skin) => skin.portrait?.currentVersion?.url)
        .slice(0, wide ? FAN.wide : FAN.compact),
    [passes, wide],
  )
  const wash = (passes ?? []).flatMap((pass) => pass.skins).find((skin) => skin.art?.currentVersion?.url)?.art
    ?.currentVersion?.url
  const count = passes?.length
  return (
    <CatalogShowcase
      title={text("Sổ sứ mệnh", "Battle Pass")}
      count={count ? text(`${count.toLocaleString(locale)} mùa`, `${count.toLocaleString(locale)} passes`) : undefined}
      wide={wide}
      align="middle"
      scene={
        <div className="wiki-pass-fan" data-layout={wide ? "wide" : "compact"}>
          {wash && <img className="wiki-pass-fan-wash" {...picture(wash, 640)} alt="" decoding="async" />}
          <ol>
            {cards.map((skin, index) => (
              <li key={skin.skinKey} style={{ "--fan-at": index, "--fan-of": cards.length } as CSSProperties}>
                <img
                  {...picture(skin.portrait!.currentVersion!.url, wide ? 160 : 110)}
                  alt=""
                  loading={index < 3 ? "eager" : "lazy"}
                  decoding="async"
                />
              </li>
            ))}
          </ol>
        </div>
      }
    />
  )
}

/** An image's sources at the width it is drawn; the full-size fallback stays off the element. */
function picture(url: string, width: number) {
  const { src, srcSet } = sizedImageSources(url, width)
  return { src, srcSet }
}
