import type { ReactNode } from "react"
import { unbroken } from "../lib/tournament-model"
import "./two-length-name.css"

/**
 * The name of a team or a competition in the two lengths the scene knows it by. A wide screen writes the whole name,
 * with the short form beside it as a tag; a phone writes the short form alone. `whole` keeps the whole name and its tag
 * on a phone too, for the title of the page or the glance that is the team's or the competition's own. `TeamName` and
 * `CompetitionName` write through this.
 */
export function TwoLengthName({
  name,
  short,
  tag,
  whole = false,
  write,
}: {
  name: string
  /** What a phone writes. */
  short: string
  /** What stands beside the whole name; null for none. */
  tag: string | null
  whole?: boolean
  /** Writes the words of a name in a way of its own, such as with links in them. */
  write?: (words: string) => ReactNode
}) {
  const long = <TaggedName name={name} tag={tag} write={write} />
  if (whole || (name === short && !tag)) return long
  return (
    <>
      <span className="name-long">{long}</span>
      <span className="name-short">{write ? write(short) : unbroken(short)}</span>
    </>
  )
}

/** A whole name with its short form beside it, which stays on the line the last word of the name is on. */
export function TaggedName({
  name,
  tag,
  write,
}: {
  name: string
  tag: string | null
  write?: (words: string) => ReactNode
}) {
  if (!tag) return <>{write ? write(name) : unbroken(name)}</>
  if (write)
    return (
      <>
        {write(name)}
        <NameTag>{tag}</NameTag>
      </>
    )
  const end = name.trimEnd().lastIndexOf(" ") + 1
  return (
    <>
      {unbroken(name.slice(0, end))}
      <span className="name-end">
        {unbroken(name.slice(end))}
        <NameTag>{tag}</NameTag>
      </span>
    </>
  )
}

/** The short form of a name, beside it. */
export function NameTag({ children }: { children: string }) {
  return (
    <>
      {" "}
      <abbr className="name-tag">{unbroken(children)}</abbr>
    </>
  )
}
