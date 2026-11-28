import { createContext, useContext, useEffect, useLayoutEffect, useRef, type ReactNode } from "react"
import type { WikiIconName } from "../components/wiki-icon"

/** One choice of a page's "more" menu on phones, such as suggesting an edit or showing where a picture comes from. */
export type WikiPageOption = {
  key: string
  label: string
  icon: WikiIconName
  onSelect: () => void
}

type Registry = (options: WikiPageOption[] | null) => void

const PageOptionsRegistry = createContext<Registry | null>(null)

/**
 * Lets the pages below offer options to the header the frame draws: `register` receives the options of the page on
 * screen, or null once it has none.
 */
export function PageOptionsProvider({ register, children }: { register: Registry; children: ReactNode }) {
  return <PageOptionsRegistry.Provider value={register}>{children}</PageOptionsRegistry.Provider>
}

/**
 * Offers `options` in the header's "more" menu while the calling component is on screen. A change of labels updates
 * the menu; a choice always runs the latest `onSelect`, so the options can close over the page's state.
 */
export function usePageOptions(options: WikiPageOption[]) {
  const register = useContext(PageOptionsRegistry)
  const latest = useRef(options)
  useLayoutEffect(() => {
    latest.current = options
  })
  const signature = options.map((option) => `${option.key}\u0000${option.label}\u0000${option.icon}`).join("\u0001")
  useEffect(() => {
    if (!register) return
    register(
      latest.current.map((option) => ({
        ...option,
        onSelect: () => latest.current.find((current) => current.key === option.key)?.onSelect(),
      })),
    )
    return () => register(null)
  }, [register, signature])
}
