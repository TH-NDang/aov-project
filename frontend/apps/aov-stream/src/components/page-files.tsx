import { lazy, useEffect, type ComponentType, type LazyExoticComponent } from "react"
import { matchPath } from "react-router"
import { useQueryClient } from "@tanstack/react-query"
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

const saving = () => (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true

/** The address inside the app a link leads to, or null for one that leaves it. */
function addressOf(target: EventTarget | null) {
  const link = target instanceof Element ? target.closest<HTMLAnchorElement>("a[href]") : null
  if (!link || link.origin !== location.origin || (link.target && link.target !== "_self")) return null
  const { pathname } = link
  if (pathname !== BASE && !pathname.startsWith(`${BASE}/`)) return null
  return pathname.slice(BASE.length) || "/"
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
    const near = (event: Event) => {
      const address = addressOf(event.target)
      if (address === null) return
      fileOf(address)?.ask()
      if (saving()) return
      window.clearTimeout(hovered)
      if (event.type === "pointerover") hovered = window.setTimeout(() => ask(address), HOVER)
      else ask(address)
    }
    const away = (event: Event) => {
      if (addressOf(event.target) !== null) window.clearTimeout(hovered)
    }
    document.addEventListener("pointerover", near, { passive: true })
    document.addEventListener("pointerout", away, { passive: true })
    document.addEventListener("touchstart", near, { passive: true })
    document.addEventListener("focusin", near)
    return () => {
      window.clearTimeout(hovered)
      document.removeEventListener("pointerover", near)
      document.removeEventListener("pointerout", away)
      document.removeEventListener("touchstart", near)
      document.removeEventListener("focusin", near)
    }
  }, [client, routes])

  useEffect(() => {
    if (saving()) return
    const warmUp = () => warm.forEach((file) => file.ask())
    if ("requestIdleCallback" in window) {
      const idle = requestIdleCallback(warmUp, { timeout: LATEST })
      return () => cancelIdleCallback(idle)
    }
    const timer = setTimeout(warmUp, 2000)
    return () => clearTimeout(timer)
  }, [warm])
}
