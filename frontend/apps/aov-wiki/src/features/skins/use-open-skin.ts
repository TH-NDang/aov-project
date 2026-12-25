import { useMemo, useState } from "react"
import { useLocation, useNavigate, useSearchParams } from "react-router"
import type { ViewerState } from "../../components/use-viewer-entry"
import { SKIN_PARAM } from "../../lib/skin-address"
import type { SkinEntry } from "../../lib/skin-api"

/**
 * The skin open over the library, kept in the address so that a link opens it and the back button closes it. Opening
 * one adds an entry to the history and moving to another replaces it, so back always returns to the library.
 */
export function useOpenSkin(skins: readonly SkinEntry[] | undefined) {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const key = params.get(SKIN_PARAM)
  const open = useMemo(() => (key && skins?.find((skin) => skin.skinKey === key)) || null, [skins, key])
  // The viewer still shows the skin while it closes.
  const [last, setLast] = useState<SkinEntry | null>(null)
  if (open && open !== last) setLast(open)

  const set = (skin: SkinEntry | null, replace: boolean, state: unknown) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        if (skin) next.set(SKIN_PARAM, skin.skinKey)
        else next.delete(SKIN_PARAM)
        return next
      },
      { replace, preventScrollReset: true, state },
    )

  return {
    open,
    shown: open ?? last,
    show: (skin: SkinEntry) => set(skin, false, { skinPreview: true } satisfies ViewerState),
    move: (skin: SkinEntry) => set(skin, true, location.state),
    close: () => {
      // A skin opened by its link has no library under it in the history, so its entry becomes the library.
      if ((location.state as ViewerState | null)?.skinPreview) void navigate(-1)
      else set(null, true, location.state)
    },
  }
}
