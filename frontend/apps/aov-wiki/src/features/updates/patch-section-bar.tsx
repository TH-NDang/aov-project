import { WikiImage } from "../../components/wiki-image"
import { useWikiText } from "../../context/wiki-context"
import { useJump, useReadingPlace } from "./use-patch-place"
import "./patch-section-bar.css"

export interface BarSection {
  id: string
  label: string
  count: number
}

export interface BarHero {
  id: string
  name: string
  image?: string
}

/**
 * The sections of a patch in one bar that stays under the header while the notes scroll: a tab per section with its
 * count, the one being read lit, and on wide screens the faces of the patch's heroes, each going to its notes. It takes
 * the place of the long index that used to stand beside the notes.
 */
export function PatchSectionBar({
  sections,
  heroes,
  wide,
}: {
  /** In the order the page shows them. */
  sections: BarSection[]
  heroes: BarHero[]
  wide: boolean
}) {
  const text = useWikiText()
  const jump = useJump()
  const active = useReadingPlace(sections.map((section) => section.id))
  const reading = useReadingPlace(wide ? heroes.map((hero) => hero.id) : [])
  const order = (id: string) => (id === "wiki-patch-videos" ? 1 : 0)
  const tabs = [...sections].sort((a, b) => order(a.id) - order(b.id))
  if (tabs.length < 2 && heroes.length < 2) return null
  return (
    <nav className="wiki-patch-bar" aria-label={text("Trong bản cập nhật này", "In this update")}>
      <ul className="wiki-patch-bar-tabs">
        {tabs.map((section) => (
          <li key={section.id}>
            <a
              href={`#${section.id}`}
              aria-current={section.id === active ? "location" : undefined}
              onClick={(event) => jump(event, section.id)}
            >
              {section.label}
              <small>{section.count}</small>
            </a>
          </li>
        ))}
      </ul>
      {wide && heroes.length > 1 && (
        <ul className="wiki-patch-bar-faces">
          {heroes.map((hero) => (
            <li key={hero.id}>
              <a
                href={`#${hero.id}`}
                title={hero.name}
                aria-current={hero.id === reading && active === "patch-hero" ? "location" : undefined}
                onClick={(event) => jump(event, hero.id)}
              >
                {hero.image ? <WikiImage frameWidth={64} src={hero.image} alt="" /> : hero.name.charAt(0)}
                <span className="sr-only">{hero.name}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </nav>
  )
}
