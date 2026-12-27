import { useEffect } from "react"
import { Link } from "react-router"
import { keepPeopleList, PEOPLE_PLACE, PEOPLE_PLACE_NAME } from "../lib/people-lists"
import { useStreamLocale } from "./stream-locale"
import "./people-kinds.css"

/**
 * The lists of the scene's people as one row of names: the channels, who plays, and the map of the teams. The open one is the page's title.
 * The open list is kept, so the main place opens on it the next time.
 */
export function PeopleKinds({ path }: { path: string }) {
  const { text } = useStreamLocale()
  useEffect(() => keepPeopleList(path), [path])
  return (
    <nav className="pp-kinds" aria-label={text(...PEOPLE_PLACE_NAME)}>
      {PEOPLE_PLACE.map((entry) => {
        const open = entry.path === path
        return (
          <Link key={entry.path} to={entry.path} aria-current={open ? "page" : undefined}>
            {open ? <h1>{text(...entry.name)}</h1> : text(...entry.name)}
          </Link>
        )
      })}
    </nav>
  )
}
