import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { namedGroups } from "@aov/ui/lib/game-mode"
import { HeroSwitchTile } from "../../components/hero-switch-tile"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { heroCatalogQuery, type HeroListItem } from "../../lib/hero-api"
import type { ModeHero } from "./mode-api"
import { ModeFold } from "./mode-fold"
import { ModeHeading } from "./mode-ui"
import "./mode-heroes.css"

/**
 * The heroes a mode lists, under the sides the mode puts them on. Heroes with something said about them stand as rows
 * with their note; a plain list of names is shown as faces, since a side can hold a hundred of them.
 */
export function ModeHeroes({ heroes }: { heroes: ModeHero[] }) {
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  if (!heroes.length) return null
  const noted = heroes.some((hero) => hero.note)
  const List = noted ? NotedHeroes : HeroFaces
  return (
    <section className="wiki-mode-section" aria-labelledby="mode-heroes">
      <ModeHeading id="mode-heroes" title={text("Tướng của chế độ", "Heroes of this mode")} count={heroes.length} />
      {namedGroups(heroes, (hero) => hero.group).map(({ name, entries }) =>
        name ? (
          <ModeFold key={name} name={name} count={entries.length} foldable={compact}>
            <List heroes={entries} />
          </ModeFold>
        ) : (
          <List key="" heroes={entries} />
        ),
      )}
    </section>
  )
}

/** The heroes of the library by their code, with their names in the reader's language. */
function useKnownHeroes() {
  const catalog = useQuery(heroCatalogQuery(useWikiContext())).data?.items
  return useMemo(() => new Map<string, HeroListItem>(catalog?.map((hero) => [hero.code, hero])), [catalog])
}

function NotedHeroes({ heroes }: { heroes: ModeHero[] }) {
  const { href } = useWikiContext()
  const known = useKnownHeroes()
  return (
    <ul className="wiki-mode-hero-list">
      {heroes.map((hero) => {
        const name = (hero.heroCode && known.get(hero.heroCode)?.name) || hero.name
        return (
          <li key={hero.name}>
            {hero.heroCode ? <Link to={href(`/hero/${hero.heroCode}`)}>{name}</Link> : <span>{name}</span>}
            {hero.note && <small>{hero.note}</small>}
          </li>
        )
      })}
    </ul>
  )
}

/** Each hero's face opens its page; one the library does not hold keeps its name. */
function HeroFaces({ heroes }: { heroes: ModeHero[] }) {
  const known = useKnownHeroes()
  return (
    <ul className="wiki-mode-hero-faces">
      {heroes.map((hero) => {
        const entry = hero.heroCode ? known.get(hero.heroCode) : undefined
        return (
          <li key={hero.name}>
            {entry ? (
              <HeroSwitchTile hero={entry} current={false} />
            ) : (
              <span className="wiki-mode-hero-name">{hero.name}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
