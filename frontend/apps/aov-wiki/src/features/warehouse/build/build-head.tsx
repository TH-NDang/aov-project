import type { ReactNode } from "react"
import { CatalogShowcase, type ShowcaseIntro } from "../../../components/catalog-showcase"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiImage } from "../../../components/wiki-image"
import type { HeroListItem } from "../../../lib/hero-api"
import "./build-head.css"

/**
 * The Build page's head: the hero the build is for as its scene, and under the title the switch that picks the hero.
 * What is equipped stays on the board alone, so nothing is drawn twice. Without a hero the page's own mark stands there.
 */
export function BuildHead({
  intro,
  hero,
  picker,
  tools,
}: {
  intro: ShowcaseIntro
  hero: HeroListItem | undefined
  picker: ReactNode
  tools: ReactNode
}) {
  const picture = hero?.portrait?.currentVersion ?? hero?.head?.currentVersion

  return (
    <CatalogShowcase
      {...intro}
      short
      note={tools}
      scene={
        picture ? (
          <>
            <WikiImage className="wiki-build-head-wash" frameWidth={128} src={picture.url} alt="" decoding="async" />
            <WikiImage className="wiki-build-head-hero" frameWidth={384} src={picture.url} alt="" decoding="async" />
          </>
        ) : (
          <span className="wiki-build-head-mark">
            <WikiIcon name="builds" size={220} />
          </span>
        )
      }
    >
      <div className="wiki-build-head-row">
        {picker}
        {!intro.wide && tools}
      </div>
    </CatalogShowcase>
  )
}
