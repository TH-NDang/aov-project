import type { ComponentProps } from "react"
import { Link } from "react-router"
import { useWayUp } from "@/hooks/use-way-up"

/**
 * A page's way back to the page above it. Where the admin came down from that page in this tab, it goes back through
 * the history, so the list returns with its search, filters and scroll as they left it; otherwise it opens the page.
 * An `onClick` that prevents the default (an unsaved edit) keeps the admin where they are.
 */
export function WayBackLink({ to, onClick, ...props }: Omit<ComponentProps<typeof Link>, "to"> & { to: string }) {
  const wayUp = useWayUp()
  return <Link to={to} onClick={wayUp(to, onClick)} {...props} />
}
