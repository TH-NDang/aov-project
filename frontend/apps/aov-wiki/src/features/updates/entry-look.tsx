import type { ComponentProps, ReactNode } from "react"
import { GameCurrencyIcon } from "@aov/ui/components/game-currency-icon"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { changeKindLabel } from "@aov/ui/lib/change-kinds"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { ChangeKindMark } from "../../components/change-tag"
import { useHeroLook } from "../../components/hero-look"
import { LookLink, LookWay, type Look } from "../../components/look-link"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import type { EntryContents } from "../../lib/entry-contents"
import type { HeroDetail } from "../../lib/hero-api"
import type { PatchPlace } from "../../lib/patch-address"
import type { PatchChangeRow } from "../../lib/updates-api"
import { Contents, Parts } from "./armory-contents"
import { usePatchPlaces } from "./use-patch-place"
import { useTierName } from "./use-tier-name"
import "./entry-look.css"

/** A hero or an armory entry of the notes, with what a look at it shows. */
export interface LookedEntry {
  spot: PatchPlace
  name: string
  kind?: string | null
  image?: string
  splash?: string
  page?: string | null
  abilityPath?: (skillKey: string) => string
  hero?: HeroDetail
  group?: string
  tier?: number | null
  gives?: EntryContents
  read?: () => EntryContents | undefined
  row: PatchChangeRow
}

/** What the patch did to an entry, for a look opened away from its notes. */
function Told({ kind, note }: { kind: string; note?: string }) {
  const { locale } = useWikiContext()
  return (
    <div className="wiki-look-told">
      <p>
        <ChangeKindMark kind={kind} size={18} />
        {changeKindLabel(kind, locale)}
      </p>
      {note && <p>{note}</p>}
    </div>
  )
}

/** An armory entry: its picture beside its price, group and tier, then all it gives. */
function ArmoryLookBody({ entry, told }: { entry: LookedEntry; told?: ReactNode }) {
  const text = useWikiText()
  const tierName = useTierName()
  const compact = usePageLayout() === "compact"
  // A card that says itself what the entry gives stays in view beside its look; a drawer covers it.
  const gives = entry.read?.()
  const shown = told || compact || !entry.gives ? gives : undefined
  const facts = [entry.group, entry.tier ? tierName(entry.tier) : undefined].filter(Boolean)
  return (
    <>
      <div className="wiki-look-armory">
        {entry.image && <WikiImage frameWidth={64} src={entry.image} alt="" />}
        <p>
          {gives?.price && (
            <b>
              <GameCurrencyIcon currency="gold" size={16} title={text("Giá vàng", "Gold price")} />
              {formatGameNumber(gives.price)}
            </b>
          )}
          {facts.map((fact) => (
            <span key={fact}>{fact}</span>
          ))}
        </p>
      </div>
      {told}
      {shown && (
        <div className="wiki-look-gives">
          <Contents gives={shown} />
          <Parts gives={shown} />
        </div>
      )}
    </>
  )
}

/**
 * An entry of the notes as a link that shows a short look at it first (`LookLink`). It leads to the entry's own page, or with
 * `note` to its notes on this page: the look then says what the patch did as well, and has a way to both.
 */
export function EntryLink({
  entry,
  note,
  ...link
}: { entry: LookedEntry; note?: { text?: string } } & Omit<ComponentProps<typeof LookLink>, "to" | "look">) {
  const text = useWikiText()
  const heroLook = useHeroLook()
  const { stepTo } = usePatchPlaces()
  const { name, page, row, hero } = entry
  const told = note && <Told kind={entry.kind ?? "UPDATED"} note={note.text} />
  const here = note && <LookWay {...stepTo(entry.spot)}>{text("Xem thay đổi", "See changes")}</LookWay>
  const heroId = row.heroId ?? hero?.id
  const look: Look = heroId
    ? heroLook(
        {
          id: heroId,
          name,
          page: page ?? undefined,
          art: entry.splash,
          detail: hero,
          abilityPath: entry.abilityPath,
        },
        { told, ways: here },
      )
    : {
        name,
        body: <ArmoryLookBody entry={entry} told={told} />,
        ways: (
          <>
            {here}
            {page && <LookWay to={page}>{text("Trang chi tiết", "Details page")}</LookWay>}
          </>
        ),
      }
  return <LookLink {...link} {...(note ? stepTo(entry.spot) : { to: page ?? "" })} look={look} follows={!!note} />
}

/** The name of an entry as the link to it, with the mark that says so: a phone has no pointer to find it with. */
export function EntryName({ entry }: { entry: LookedEntry }) {
  return (
    <EntryLink entry={entry} className="wiki-entry-name">
      {entry.name}
      <WikiIcon name="chevronRight" size={14} />
    </EntryLink>
  )
}
