import type { RefObject } from "react"
import { useAdminNav } from "./admin-nav"
import { NavTabBar } from "./nav-tab-bar"
import { SideMenu } from "./side-menu"

/** The navigation of wide screens: every page in one column beside the content. */
export function SideNavigation() {
  const { layout } = useAdminNav()
  return layout === "compact" ? null : <SideMenu />
}

/** The navigation of compact screens: a bar along the bottom, out of the way while `content` is read. */
export function CompactNavigation({ content }: { content: RefObject<HTMLElement | null> }) {
  const { layout } = useAdminNav()
  return layout === "compact" ? <NavTabBar content={content} /> : null
}
