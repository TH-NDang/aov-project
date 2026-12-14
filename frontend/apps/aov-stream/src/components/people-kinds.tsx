import { useEffect } from "react"
import { Link } from "react-router"
import { keepPeopleList, PEOPLE_PLACE, PEOPLE_PLACE_NAME } from "../lib/people-lists"
import { useStreamLocale } from "./stream-locale"
import "./people-kinds.css"

/**
 * The lists of the scene's people as one row: teams, players, staff and creators. The open one is the page's title,
 * with its count beside it on wide screens; a phone draws the row as a switch of four parts. The open list is
 * kept, so the main place opens on it the next time.
 */
export function PeopleKinds({ path, total }: { path: string; total?: number }) {
  const { text, languageTag } = useStreamLocale()
  useEffect(() => keepPeopleList(path), [path])
  return (
    <nav className="pp-kinds" aria-label={text(...PEOPLE_PLACE_NAME)}>
      {PEOPLE_PLACE.map((entry) => {
        const open = entry.path === path
        return (
          <Link key={entry.path} to={entry.path} replace aria-current={open ? "page" : undefined}>
            {open ? <h1>{text(...entry.name)}</h1> : text(...entry.name)}
            {open && total != null && <small>{total.toLocaleString(languageTag)}</small>}
          </Link>
        )
      })}
    </nav>
  )
}
