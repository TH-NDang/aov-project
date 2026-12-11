import { changeKindLabel, changeKindTone } from "@aov/ui/lib/change-kinds"
import type { CSSProperties, ReactNode } from "react"
import { ChangeKindMark } from "../../components/change-tag"
import { FormFaces } from "../../components/form-faces"
import { FormTags } from "../../components/form-tags"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import type { FormLabel } from "../../lib/hero-form-labels"
import { useJump } from "./use-patch-place"
import "./patch-overview.css"

/** One count of what a patch holds, going to its section. */
export interface OverviewTile {
  key: string
  target: string
  count: number
  label: string
  /** What the count is made of, in a few words or marks. */
  detail?: ReactNode
}

/** The heroes of one kind of change, each going to its notes; a hero with forms says which forms took the change. */
export interface OverviewKind {
  kind: string
  heroes: {
    id: string
    name: string
    image?: string
    /** For a hero with forms (ADR-024), the own pictures of the forms under this kind, side by side. */
    images?: string[]
    forms?: FormLabel[]
  }[]
}

/**
 * A patch at a glance, under its head: how many heroes, armory entries, fixes and videos it has, each count going to its
 * section; then its heroes sorted by kind of change, one block per kind sized by how many heroes it holds, so a patch
 * that mostly tweaks reads that way before any note is opened.
 */
export function PatchOverview({ tiles, kinds }: { tiles: OverviewTile[]; kinds: OverviewKind[] }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const jump = useJump()
  if (!tiles.length) return null
  return (
    <section className="wiki-patch-overview" aria-label={text("Tổng quan", "Overview")}>
      <ul className="wiki-patch-overview-tiles" data-count={tiles.length}>
        {tiles.map((tile) => (
          <li key={tile.key}>
            <a
              className="wiki-patch-overview-tile"
              href={`#${tile.target}`}
              onClick={(event) => jump(event, tile.target)}
            >
              <b>{tile.count}</b>
              <span className="wiki-patch-overview-label">{tile.label}</span>
              {tile.detail && (
                <span className="wiki-patch-overview-detail" data-text={typeof tile.detail === "string" || undefined}>
                  {tile.detail}
                </span>
              )}
            </a>
          </li>
        ))}
      </ul>
      {kinds.length > 0 && (
        <ul className="wiki-patch-overview-kinds">
          {kinds.map(({ kind, heroes }) => (
            <li
              key={kind}
              className="wiki-patch-overview-kind"
              data-tone={changeKindTone(kind)}
              style={{ "--heroes": heroes.length } as CSSProperties}
            >
              <h3>
                <ChangeKindMark kind={kind} size={18} />
                {changeKindLabel(kind, locale)}
                <small>{heroes.length}</small>
              </h3>
              <ul>
                {heroes.map((hero) => {
                  const images = hero.images?.length ? hero.images : [hero.image]
                  return (
                    <li key={hero.id}>
                      <a href={`#${hero.id}`} onClick={(event) => jump(event, hero.id)}>
                        <span className="wiki-patch-overview-face" aria-hidden="true">
                          {images.some(Boolean) ? <FormFaces images={images} frameWidth={64} /> : hero.name.charAt(0)}
                        </span>
                        {hero.name}
                        {hero.forms && <FormTags forms={hero.forms} pictures={!hero.images?.length} />}
                      </a>
                    </li>
                  )
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
