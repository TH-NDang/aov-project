import { lazy, useEffect, useMemo, type ComponentType, type LazyExoticComponent } from "react"
import { matchPath } from "react-router"
import { watchLinkIntent } from "@aov/ui/lib/link-intent"
import { readWikiAddress } from "@aov/ui/lib/wiki-routes"

/** The file of a page: fetched when the page is first opened, or ahead of that when a link to it is about to be. */
export type PageFile = {
  /** The page, once its file is here. */
  here(): ComponentType | null
  /** Asks for the file ahead of its need; one that could not be had is asked for anew next time. */
  ask(): void
  Lazy: LazyExoticComponent<ComponentType>
}

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "")

/** Makes the file of a page from its module and the name it exports the page under. */
export function pageFile<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K): PageFile {
  let here: ComponentType | null = null
  let asked: Promise<{ default: ComponentType }> | null = null
  const file = () =>
    (asked ??= load().then(
      (module) => {
        here = module[name]
        return { default: here }
      },
      (error: unknown) => {
        asked = null
        throw error
      },
    ))
  return { here: () => here, ask: () => void file().catch(() => undefined), Lazy: lazy(file) }
}

/**
 * Draws a page. One whose file is here is drawn at once: React.lazy would still wait a turn for it and show the
 * stand-in meanwhile, which the reader sees as the page jumping in. What it is drawn by stays while the page is open: going
 * from the lazy page to the file itself on a later render would throw the page away and build it anew under the reader.
 */
export function OnDemandPage({ file }: { file: PageFile }) {
  const Page = useMemo(() => file.here() ?? file.Lazy, [file])
  return <Page />
}

/**
 * Asks for the file of a page as soon as the pointer, a finger or the focus comes to a link to it, so the page usually
 * opens without waiting for its code. Links carry the address in the reader's language; `routes` match the internal
 * path it stands for, first match wins.
 */
export function usePagesAhead(routes: readonly (readonly [string, PageFile])[]) {
  useEffect(
    () =>
      watchLinkIntent(BASE, (address) => {
        const { internalPath } = readWikiAddress(address)
        routes.find(([path]) => matchPath(path, internalPath))?.[1].ask()
      }),
    [routes],
  )
}
