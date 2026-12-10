import { lazy, useEffect, type ComponentType, type LazyExoticComponent } from "react"
import { matchPath } from "react-router"
import { useQueryClient } from "@tanstack/react-query"
import { savesData, watchLinkIntent } from "@aov/ui/lib/link-intent"
import { prefetchPageData } from "../lib/page-data"
import { onDemand, type OnDemand } from "./on-demand"

/** The file of a page: fetched when the page is first opened, or ahead of that when a link to it is about to be. */
export type PageFile = OnDemand<object> & { Lazy: LazyExoticComponent<ComponentType<object>> }

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "")
/** How long a hovered link waits before its page's data is asked for, so a pointer passing over it asks nothing. */
const HOVER = 80
/** How long an address asked for ahead is left alone, as its data is kept that long. */
const KEPT = 30_000
/** The longest a browser may put off what it does when idle. */
const LATEST = 5000

/** Makes the file of a page from its module and the name it exports the page under. */
export function pageFile<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K): PageFile {
  const file = onDemand<object>(() => load().then((module) => module[name]))
  return { ...file, Lazy: lazy(file.file) }
}

/**
 * Draws a page. One whose file is here is drawn at once: React.lazy would still wait a turn for it, and the moment of
 * stand-in in between is what the reader saw as the page jumping in.
 */
export function OnDemandPage({ file }: { file: PageFile }) {
  const Here = file.here()
  return Here ? <Here /> : <file.Lazy />
}

/**
 * Asks for what a page needs before it is opened: its file as soon as the pointer, a finger or the focus comes to a
 * link to it, and its data once the pointer has stayed there a moment. Once the first page is drawn and the browser
 * has nothing else to do, the files of `warm` come too, so most pages open without waiting for their code.
 */
export function usePagesAhead(routes: readonly (readonly [string, PageFile])[], warm: readonly PageFile[]) {
  const client = useQueryClient()
  useEffect(() => {
    const asked = new Map<string, number>()
    let hovered = 0
    const fileOf = (address: string) => routes.find(([path]) => matchPath(path, address))?.[1]
    const ask = (address: string) => {
      const last = asked.get(address)
      if (last !== undefined && performance.now() - last < KEPT) return
      asked.set(address, performance.now())
      prefetchPageData(client, address)
    }
    const stop = watchLinkIntent(
      BASE,
      (address, how) => {
        fileOf(address)?.ask()
        if (savesData()) return
        window.clearTimeout(hovered)
        if (how === "point") hovered = window.setTimeout(() => ask(address), HOVER)
        else ask(address)
      },
      () => window.clearTimeout(hovered),
    )
    return () => {
      window.clearTimeout(hovered)
      stop()
    }
  }, [client, routes])

  useEffect(() => {
    if (savesData()) return
    const warmUp = () => warm.forEach((file) => file.ask())
    if ("requestIdleCallback" in window) {
      const idle = requestIdleCallback(warmUp, { timeout: LATEST })
      return () => cancelIdleCallback(idle)
    }
    const timer = setTimeout(warmUp, 2000)
    return () => clearTimeout(timer)
  }, [warm])
}
