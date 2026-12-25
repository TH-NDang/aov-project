import { changeKindLabel, changeKindTone } from "@aov/ui/lib/change-kinds"
import { ChangeKindMark } from "../../components/change-tag"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import type { PatchPlace } from "../../lib/patch-address"
import { PlaceLink } from "./patch-place-link"
import "./patch-kinds.css"

/** The heroes of one kind of change, each going to its notes. */
export interface PatchKind {
  kind: string
  heroes: { spot: PatchPlace; name: string; image?: string }[]
}

/**
 * The heroes of a patch before any note is read: a line per kind of change, its mark and word first, then its heroes,
 * each going to its notes.
 */
export function PatchKinds({ kinds }: { kinds: PatchKind[] }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  return (
    <ul className="wiki-patch-kinds" aria-label={text("Tướng theo loại thay đổi", "Heroes by kind of change")}>
      {kinds.map(({ kind, heroes }) => (
        <li key={kind} className="wiki-patch-kind" data-tone={changeKindTone(kind)}>
          <h2>
            <ChangeKindMark kind={kind} size={18} />
            {changeKindLabel(kind, locale)}
            <small>{heroes.length}</small>
          </h2>
          <ul>
            {heroes.map((hero) => (
              <li key={hero.spot.entry}>
                <PlaceLink place={hero.spot}>
                  <span className="wiki-patch-kind-face" aria-hidden="true">
                    {hero.image ? <WikiImage frameWidth={64} src={hero.image} alt="" /> : hero.name.charAt(0)}
                  </span>
                  {hero.name}
                </PlaceLink>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}
