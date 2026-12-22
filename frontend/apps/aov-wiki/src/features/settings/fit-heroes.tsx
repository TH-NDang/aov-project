import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { heroTraitIcons } from "@aov/ui/components/hero-trait-icons"
import { heroTraitInfo } from "@aov/ui/lib/hero-traits"
import { useHeroLinks, type HeroLink } from "../../components/use-hero-links"
import { WikiImage } from "../../components/wiki-image"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { heroTraitIndexQuery } from "../../lib/hero-api"
import type { SettingFit } from "../../lib/game-settings/settings-needs"
import "./fit-heroes.css"

/** How many faces a trait's row shows before the button that opens the rest. */
const FIRST_FACES = 12

function HeroFace({ hero, named }: { hero: HeroLink; named: boolean }) {
  const { href } = useWikiContext()
  const image = hero.head?.currentVersion?.url
  const face = image ? (
    <WikiImage frameWidth={72} src={image} alt="" width="36" height="36" loading="lazy" decoding="async" />
  ) : (
    <span className="wiki-fit-hero-initial" aria-hidden="true">
      {hero.name.charAt(0)}
    </span>
  )
  if (named)
    return (
      <Link className="wiki-fit-hero" data-named="" to={href(hero.path)}>
        {face}
        <span>{hero.name}</span>
      </Link>
    )
  return (
    <WikiTip title={hero.name}>
      <Link className="wiki-fit-hero" to={href(hero.path)} aria-label={hero.name}>
        {face}
      </Link>
    </WikiTip>
  )
}

/** Every hero tagged with a trait on the Wiki's hero pages, in the reader's alphabet. */
function useTraitHeroes(code: string | undefined) {
  const { region, locale } = useWikiContext()
  const index = useQuery({ ...heroTraitIndexQuery(region), enabled: !!code })
  const links = useHeroLinks()
  const entries = index.data?.traits.find((trait) => trait.code === code)?.heroes ?? []
  const heroes = entries.flatMap((entry) => {
    const link = links.get(entry.id)
    return link ? [link] : []
  })
  return heroes.sort((first, second) => first.name.localeCompare(second.name, locale))
}

/**
 * Who a setting pays off for: the words, then the heroes. Heroes the sources name stand with their names; for a trait,
 * every hero the Wiki tags with it stands as a face, the first few at once and the rest on request.
 */
export function FitHeroes({ fit }: { fit: SettingFit }) {
  const text = useWikiText()
  const links = useHeroLinks()
  const traitHeroes = useTraitHeroes(fit.trait)
  const [all, setAll] = useState(false)
  const named = (fit.heroes ?? []).flatMap((code) => {
    const link = [...links.values()].find((hero) => hero.code === code && hero.path === `/hero/${code}`)
    return link ? [link] : []
  })
  const info = fit.trait ? heroTraitInfo(fit.trait) : undefined
  const TraitIcon = info ? heroTraitIcons[info.code] : undefined
  const shown = all ? traitHeroes : traitHeroes.slice(0, FIRST_FACES)
  const more = traitHeroes.length - shown.length

  return (
    <div className="wiki-fit-heroes">
      <p className="wiki-fit-who">
        <span className="wiki-fit-label">{text("Hợp với", "Suits")}</span>
        {text(...fit.who)}
      </p>
      {named.length > 0 && (
        <ul className="wiki-fit-faces" data-named="">
          {named.map((hero) => (
            <li key={hero.path}>
              <HeroFace hero={hero} named />
            </li>
          ))}
        </ul>
      )}
      {info && TraitIcon && traitHeroes.length > 0 && (
        <>
          <p className="wiki-fit-trait">
            <TraitIcon size={16} />
            {text(`${info.vi}: ${traitHeroes.length} tướng`, `${info.en}: ${traitHeroes.length} heroes`)}
          </p>
          <ul className="wiki-fit-faces">
            {shown.map((hero) => (
              <li key={hero.path}>
                <HeroFace hero={hero} named={false} />
              </li>
            ))}
            {(more > 0 || all) && (
              <li>
                <button
                  type="button"
                  className="wiki-fit-more"
                  onClick={() => setAll(!all)}
                  aria-expanded={all}
                  aria-label={all ? undefined : text(`Hiện thêm ${more} tướng`, `Show ${more} more heroes`)}
                >
                  {all ? text("Thu gọn", "Fewer") : `+${more}`}
                </button>
              </li>
            )}
          </ul>
        </>
      )}
    </div>
  )
}
