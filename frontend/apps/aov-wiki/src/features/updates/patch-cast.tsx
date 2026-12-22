import { keepFormsTogether } from "@aov/ui/lib/hero-form-changes"
import { changeKindLabel, countChangeKinds } from "@aov/ui/lib/change-kinds"
import { ChangeKindMark } from "../../components/change-tag"
import { WikiImage } from "../../components/wiki-image"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiContext } from "../../context/wiki-context"
import type { HeroFace } from "./hero-rows"
import "./patch-cast.css"

/** How many heroes stand in the row of the update in force. */
const CAST = { wide: 6, compact: 5 }

export interface CastHero {
  kind: string
  hero?: HeroFace
  /** The hero that holds this one's form, and the form's place among its hero's. */
  holder?: string | null
  formOrder: number
}

/** The heroes with a picture, a hero's forms next to each other where the first of them stands (ADR-024). */
export function castOf(heroes: readonly CastHero[]) {
  return keepFormsTogether(
    heroes.filter(({ hero }) => hero?.portrait || hero?.image),
    (entry) => entry.holder,
    (entry) => entry.formOrder,
  )
}

/**
 * The heroes of the update in force as tall cards side by side, the strongest changes first, each with its kind's mark
 * at its foot. `heroes` left out holds their places while the notes load.
 */
export function PatchCast({ heroes, layout }: { heroes?: readonly CastHero[]; layout: "wide" | "compact" }) {
  const { locale } = useWikiContext()
  return (
    <span className="wiki-updates-cast">
      {heroes
        ? heroes.slice(0, CAST[layout]).map(({ hero, kind }, index) => (
            <WikiTip key={index} title={hero!.name} line={changeKindLabel(kind, locale)}>
              <span className="wiki-updates-cast-card">
                <WikiImage frameWidth={96} src={(hero!.portrait ?? hero!.image)!} alt="" loading="eager" />
                <span className="wiki-updates-cast-mark" aria-hidden="true">
                  <ChangeKindMark kind={kind} size={20} />
                </span>
              </span>
            </WikiTip>
          ))
        : Array.from({ length: CAST[layout] }, (_, index) => <span key={index} className="wiki-updates-cast-card" />)}
    </span>
  )
}

/** How many heroes an update changed by kind: each kind's mark and its count, named while the pointer rests on it. */
export function KindTally({ kinds }: { kinds: readonly string[] }) {
  const { locale } = useWikiContext()
  return (
    <span className="wiki-updates-tally">
      {countChangeKinds(kinds).map(({ kind, count }) => (
        <WikiTip key={kind} title={changeKindLabel(kind, locale)} line={String(count)}>
          <span className="wiki-updates-tally-kind">
            <ChangeKindMark kind={kind} size={20} />
            <span className="sr-only">{changeKindLabel(kind, locale)}: </span>
            {count}
          </span>
        </WikiTip>
      ))}
    </span>
  )
}
