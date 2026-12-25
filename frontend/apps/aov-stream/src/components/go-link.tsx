import type { ComponentProps, ReactElement, ReactNode } from "react"
import { Link } from "react-router"
import { useNameGlance, type NameKind } from "./name-glance"
import { StreamIcon } from "./stream-icon"
import "./go-link.css"

type GoLinkProps = Omit<ComponentProps<"a">, "href" | "children"> & {
  to: string
  /** No line under the name at rest, where a card or a row around it already shows that it opens. */
  plain?: boolean
  /** Inside a sentence, where an arrow would come between the name and its comma: a line under the name instead. */
  prose?: boolean
  /** A heading that opens a page: a small chevron after the name says so, with no line under it. */
  onward?: boolean
  children: ReactNode
}

/**
 * A name that opens another page. A faint line under it says so before anyone points at it, the same on every page, and
 * takes the accent when pointed at; nothing comes between the name and the words after it. A whole address leads to
 * another site, the Wiki, and says so with a small arrow out.
 */
export function GoLink({
  to,
  plain = false,
  prose = false,
  onward = false,
  className,
  children,
  ...link
}: GoLinkProps) {
  const props = {
    ...link,
    className: ["hub-go", prose && "hub-go-prose", className].filter(Boolean).join(" "),
    "data-plain": plain || undefined,
  }
  if (!to.startsWith("/"))
    return (
      <a {...props} href={to}>
        {children}
        {!plain && !prose && <StreamIcon name="external" size={12} />}
      </a>
    )
  return (
    <Link {...props} to={to}>
      {children}
      {onward && (
        <span className="hub-go-onward" aria-hidden="true">
          <StreamIcon name="chevronRight" size={14} />
        </span>
      )}
    </Link>
  )
}

/**
 * A team's or a player's name, linked to its page. Every team and player of a published competition has one; that
 * page gives way to the one their owners run, once it is published. `children` replace the plain name where the
 * name is drawn in more than one form. Where the page offers it, the name shows its team or player at a glance first;
 * `still` keeps it to the link where what stands around the name already shows them.
 */
export function EntityPageLink({
  kind,
  id,
  name,
  plain,
  still = false,
  children,
}: {
  kind: "TEAM" | "PLAYER"
  id: string
  name: string
  plain?: boolean
  still?: boolean
  children?: ReactNode
}) {
  const glance = useNameGlance()
  const link = (
    <GoLink to={`/${kind === "TEAM" ? "teams" : "players"}/${id}`} plain={plain}>
      {children ?? name}
    </GoLink>
  )
  return glance && !still ? glance(kind, id, link) : link
}

/**
 * A team's logo or a player's photo beside their name, which shows them at a glance as the name does where the page
 * offers it: pointed at on a wide screen, tapped on a phone. The name stays the way to their page.
 */
export function EntityPicture({
  kind,
  id,
  children,
}: {
  kind: NameKind
  id: string | null | undefined
  /** The picture: one element that takes what the glance gives it, as `StreamImage` does. */
  children: ReactElement
}) {
  const glance = useNameGlance()
  return glance && id ? glance(kind, id, children) : children
}
