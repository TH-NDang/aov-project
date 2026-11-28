import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { RankBadge } from "@aov/ui/components/rank-badge"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { heroTraitInfo, type HeroTraitGroup } from "@aov/ui/lib/hero-traits"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { WikiImage } from "../../../components/wiki-image"
import { heroCatalogQuery, heroTraitIndexQuery, type HeroMedia } from "../../../lib/hero-api"
import { heroFormPath } from "../../../lib/hero-forms"
import { traitLadder } from "../model/hero-trait-standing"
import "./hero-trait-ranking.css"

/** The mark of each group of traits, from the same set as the stats on the page. */
export const TRAIT_GROUP_ICONS: Record<HeroTraitGroup, (typeof gameplayIcons)[keyof typeof gameplayIcons]> = {
  DAMAGE: gameplayIcons.sword,
  MOBILITY: gameplayIcons.boot,
  SURVIVAL: gameplayIcons.shield,
  CONTROL: gameplayIcons.stun,
  TEAM: gameplayIcons.heal,
}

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

/** Five segments like the game's own bars above, filled up to how strong the trait is in the kit. */
export function TraitTier({
  tier,
  label,
  className,
}: {
  tier: number | null | undefined
  label?: string
  /** A class of the sheet around it, to place the bar there. */
  className?: string
}) {
  if (tier == null) return null
  return (
    <span
      className={className ? `wiki-trait-tier ${className}` : "wiki-trait-tier"}
      role="meter"
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={5}
      aria-valuenow={tier}
    >
      {Array.from({ length: 5 }, (_, index) => (
        <span key={index} data-on={index < tier || undefined} />
      ))}
    </span>
  )
}

function HeroHead({ link }: { link: HeroLink | undefined }) {
  const image = link?.head?.currentVersion?.url
  if (!image)
    return (
      <span className="wiki-trait-ladder-initial" aria-hidden="true">
        {link?.name.charAt(0) ?? "?"}
      </span>
    )
  return <WikiImage frameWidth={64} src={image} alt="" width="32" height="32" loading="lazy" decoding="async" />
}

/** Every hero with the trait, strongest first, with this hero marked and brought into view. */
function TraitLadder({ code, heroId }: { code: string; heroId: string }) {
  const { region, href } = useWikiContext()
  const text = useWikiText()
  const index = useQuery(heroTraitIndexQuery(region))
  const links = useHeroLinks()
  const list = useRef<HTMLOListElement>(null)
  const own = useRef<HTMLLIElement>(null)
  const heroes = traitLadder(index.data?.traits.find((entry) => entry.code === code)?.heroes ?? [])
  // Only the list scrolls to the hero: scrolling it into view would move the page and the sheet as well.
  useEffect(() => {
    const box = list.current
    const row = own.current
    if (box && row) box.scrollTop = row.offsetTop - (box.clientHeight - row.offsetHeight) / 2
  }, [heroes.length])

  return (
    <ol className="wiki-trait-ladder" ref={list}>
      {heroes.map((entry) => {
        const link = links.get(entry.id)
        const current = entry.id === heroId
        const body = (
          <>
            <span className="wiki-trait-ladder-rank">
              {entry.rank == null ? "–" : <RankBadge place={entry.rank} size={28} />}
            </span>
            <HeroHead link={link} />
            <span className="wiki-trait-ladder-name">{link?.name ?? entry.code}</span>
            <TraitTier tier={entry.tier} label={text("Mức", "Strength")} />
          </>
        )
        return (
          <li key={entry.id} ref={current ? own : undefined} aria-current={current || undefined}>
            {link && !current ? <Link to={href(link.path)}>{body}</Link> : <span>{body}</span>}
          </li>
        )
      })}
    </ol>
  )
}

/** Opens the ranking of a trait from anything that names it: a popover on wide screens, a bottom sheet on phones. */
export function TraitRanking({
  code,
  heroId,
  of,
  children,
}: {
  code: string
  heroId: string
  of: number
  /** The trigger, a button. */
  children: ReactNode
}) {
  const text = useWikiText()
  const [open, setOpen] = useState(false)
  const info = heroTraitInfo(code)
  if (!info) return <>{children}</>
  const Icon = TRAIT_GROUP_ICONS[info.group]
  const name = text(info.vi, info.en)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        drawerTitle={name}
        className="wiki-trait-ranking"
        data-group={info.group}
        align="start"
        sideOffset={8}
        collisionPadding={12}
      >
        <header className="wiki-trait-ranking-head">
          <Icon size={18} />
          <strong>{name}</strong>
          <span>{text(`${of} tướng`, `${of} heroes`)}</span>
        </header>
        {open && <TraitLadder code={code} heroId={heroId} />}
      </PopoverContent>
    </Popover>
  )
}
