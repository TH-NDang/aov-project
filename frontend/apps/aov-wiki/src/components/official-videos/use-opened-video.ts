import { useLocation, useNavigate, useSearchParams } from "react-router"

/** What the history entry that opened a player remembers, so closing it goes back instead of adding a step. */
interface OpenedEntry {
  openedBy?: string
}

/**
 * The video a player shows, kept in the address under `name` so a link opens it and Back closes it. Opening adds a
 * step to the history; moving to another video in the same player replaces it.
 */
export function useOpenedVideo(name: "watch" | "short") {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const entry = location.state as OpenedEntry | null
  const set = (id: string | null, replace: boolean, state: unknown) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        if (id) next.set(name, id)
        else next.delete(name)
        return next
      },
      { replace, preventScrollReset: true, state },
    )
  return {
    id: params.get(name),
    open: (id: string) => set(id, false, { ...(location.state as object | null), openedBy: name }),
    select: (id: string) => set(id, true, location.state),
    close: () => {
      if (entry?.openedBy === name) void navigate(-1)
      else set(null, true, location.state)
    },
  }
}
