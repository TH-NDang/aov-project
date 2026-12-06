import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { heroTraitGroupIcons } from "@aov/ui/components/hero-trait-icons"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { heroTraitInfo } from "@aov/ui/lib/hero-traits"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { WikiImage } from "../../../components/wiki-image"
import { heroCatalogQuery, heroTraitIndexQuery, type HeroMedia } from "../../../lib/hero-api"
import { heroFormPath } from "../../../lib/hero-forms"
import { alphabetical } from "../model/hero-trait-list"
import "./hero-trait-heroes.css"

export interface HeroLink {
  name: string
  path: string
  head?: HeroMedia
}

/** Every hero and form readers can open, by id, so lists of other heroes can name and link them. */
export function useHeroLinks() {
  const scope = useWikiContext()
  const catalog = useQuery(heroCatalogQuery(scope))
  return useMemo(() => {
    const links = new Map<string, HeroLink>()
    for (const hero of catalog.data?.items ?? []) {
      links.set(hero.id, { name: hero.name, path: `/hero/${hero.code}`, head: hero.head })
      for (const form of hero.forms ?? [])
        links.set(form.id, {
          name: form.name,
          path: heroFormPath(hero.code, form.formKey, hero.forms),
          head: form.head ?? hero.head,
        })
    }
    return links
  }, [catalog.data])
}

function HeroHead({ link }: { link: HeroLink | undefined }) {
  const image = link?.head?.currentVersion?.url
  if (!image)
    return (
      <span className="wiki-trait-hero-initial" aria-hidden="true">
        {link?.name.charAt(0) ?? "?"}
      </span>
    )
  return <WikiImage frameWidth={64} src={image} alt="" width="32" height="32" loading="lazy" decoding="async" />
}

/** Every hero with the trait in alphabetical order, this hero marked and brought into view. */
function TraitHeroList({ code, heroId }: { code: string; heroId: string }) {
  const { region, locale, href } = useWikiContext()
  const index = useQuery(heroTraitIndexQuery(region))
  const links = useHeroLinks()
  const list = useRef<HTMLUListElement>(null)
  const own = useRef<HTMLLIElement>(null)
  const heroes = alphabetical(
    index.data?.traits.find((entry) => entry.code === code)?.heroes ?? [],
    (entry) => links.get(entry.id)?.name ?? entry.code,
    locale,
  )
  // Only the list scrolls to the hero: scrolling it into view would move the page and the sheet as well.
  useEffect(() => {
    const box = list.current
    const row = own.current
    if (box && row) box.scrollTop = row.offsetTop - (box.clientHeight - row.offsetHeight) / 2
  }, [heroes.length])

  return (
    <ul className="wiki-trait-hero-list" ref={list}>
      {heroes.map((entry) => {
        const link = links.get(entry.id)
        const current = entry.id === heroId
        const body = (
          <>
            <HeroHead link={link} />
            <span className="wiki-trait-hero-name">{link?.name ?? entry.code}</span>
          </>
        )
        return (
          <li key={entry.id} ref={current ? own : undefined} aria-current={current || undefined}>
            {link && !current ? <Link to={href(link.path)}>{body}</Link> : <span>{body}</span>}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Opens the heroes that share a trait from anything that names it: a popover on wide screens, a bottom sheet on
 * phones.
 */
export function TraitHeroes({
  code,
  heroId,
  of,
  note,
  children,
}: {
  code: string
  heroId: string
  of: number
  /** What the editor noted about the trait on this hero, written over the list. */
  note?: string | null
  /** The trigger, a button. */
  children: ReactNode
}) {
  const text = useWikiText()
  const [open, setOpen] = useState(false)
  const info = heroTraitInfo(code)
  if (!info) return <>{children}</>
  const Icon = heroTraitGroupIcons[info.group]
  const name = text(info.vi, info.en)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        drawerTitle={name}
        className="wiki-trait-heroes"
        data-trait-group={info.group}
        align="start"
        sideOffset={8}
        collisionPadding={12}
      >
        <header className="wiki-trait-heroes-head">
          <Icon size={18} />
          <strong>{name}</strong>
          <span>{text(`${of} tướng`, `${of} heroes`)}</span>
        </header>
        {note && <p className="wiki-trait-heroes-note">{note}</p>}
        {open && <TraitHeroList code={code} heroId={heroId} />}
      </PopoverContent>
    </Popover>
  )
}
