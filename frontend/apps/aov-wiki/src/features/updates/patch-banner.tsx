import { changeKindLabel } from "@aov/ui/lib/change-kinds"
import type { ReactNode } from "react"
import { ChangeKindMark } from "../../components/change-tag"
import { WikiBreadcrumb, type BreadcrumbStep } from "../../components/wiki-breadcrumb"
import { FormFaces } from "../../components/form-faces"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { useJump } from "./use-patch-place"
import "./patch-banner.css"

/** A hero standing in the head of a patch: its tall picture, its name, its kind of change and its card on the page. */
export interface BannerHero {
  id: string
  name: string
  kind: string
  /** The tall card picture; a hero with none yet, such as one still being drawn, gets a framed question mark. */
  portrait?: string
  /** For a hero with forms that stands for several (ADR-024), each form's own card picture, side by side. */
  portraits?: string[]
  /** False while the hero is still being read, so its card stays empty rather than asking. */
  settled: boolean
}

/**
 * The head of a patch page: the patch's heroes as tall cards over a wash of the first one's splash art, and on the left
 * the way back, the patch's state, its name, its facts and when each market got it. A card goes to the hero's notes
 * further down. Phones put the cards on top as a row that scrolls sideways and the text under them.
 */
export function PatchBanner({
  title,
  trail,
  tag,
  facts,
  markets,
  heroes,
  all,
  backdrop,
  wide,
  testServer,
}: {
  title: string
  trail: BreadcrumbStep[]
  /** The patch's state, such as the test server mark or "Current". */
  tag?: ReactNode
  facts: ReactNode
  markets?: ReactNode
  heroes: BannerHero[]
  /** All the heroes of the patch, counted on a last card that goes to their section; null to leave the card out. */
  all: { count: number; target: string } | null
  backdrop?: string
  wide: boolean
  testServer: boolean
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const jump = useJump()
  return (
    <header
      className="wiki-frame wiki-patch-banner"
      data-layout={wide ? "wide" : "compact"}
      data-test={testServer || undefined}
    >
      <div className="wiki-patch-banner-wash" aria-hidden="true">
        {backdrop && (
          <WikiImage className="wiki-patch-banner-art" frameWidth={768} src={backdrop} alt="" placeholder={false} />
        )}
      </div>
      <div className="wiki-patch-banner-text">
        {wide && <WikiBreadcrumb className="wiki-patch-banner-trail" steps={trail} />}
        {tag && <div className="wiki-patch-banner-tag">{tag}</div>}
        <h1>{title}</h1>
        <div className="wiki-patch-banner-facts">{facts}</div>
        {markets}
      </div>
      {heroes.length > 0 && (
        <nav className="wiki-patch-banner-cast" aria-label={text("Tướng trong bản cập nhật", "Heroes in this update")}>
          <ul>
            {heroes.map((hero) => (
              <li key={hero.id}>
                <a
                  href={`#${hero.id}`}
                  className="wiki-patch-banner-card"
                  data-blank={!hero.portrait && !hero.portraits && hero.settled ? "" : undefined}
                  onClick={(event) => jump(event, hero.id)}
                >
                  {hero.portraits || hero.portrait ? (
                    <FormFaces
                      className="wiki-patch-banner-portrait"
                      images={hero.portraits ?? [hero.portrait]}
                      frameWidth={128}
                    />
                  ) : (
                    hero.settled && (
                      <span className="wiki-patch-banner-unknown" aria-hidden="true">
                        ?
                      </span>
                    )
                  )}
                  <span className="wiki-patch-banner-name">{hero.name}</span>
                  <span className="wiki-patch-banner-mark">
                    <ChangeKindMark kind={hero.kind} size={20} />
                    <span className="sr-only">{changeKindLabel(hero.kind, locale)}</span>
                  </span>
                </a>
              </li>
            ))}
            {all && (
              <li data-all="">
                <a
                  href={`#${all.target}`}
                  className="wiki-patch-banner-card wiki-patch-banner-all"
                  onClick={(event) => jump(event, all.target)}
                >
                  <b>{all.count}</b>
                  <span>{text("tướng", all.count === 1 ? "hero" : "heroes")}</span>
                </a>
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  )
}
