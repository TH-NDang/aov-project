import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type DragEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react"
import type { PictureThing } from "../../model/picture-reading"
import "./picture-drop.css"

/** How a thing is held: dragged with the mouse, or picked by a press and put by a second one (touch, keyboard). */
type Holding = { thing: PictureThing; by: "drag" | "press" } | null

type DropContext = {
  holding: Holding
  hold: (thing: PictureThing | null, by?: "drag" | "press") => void
  /** Tells the reading that a thing was recorded, so it shows as used. */
  taken: (thing: PictureThing) => void
}

const Context = createContext<DropContext | null>(null)

/** The props an element takes to receive things of the picture; none while nothing it takes is held. */
export type DropZone = {
  "data-picture-drop"?: "ready"
  onDragOver?: (event: DragEvent<HTMLElement>) => void
  onDragLeave?: (event: DragEvent<HTMLElement>) => void
  onDrop?: (event: DragEvent<HTMLElement>) => void
  onPointerDownCapture?: (event: PointerEvent<HTMLElement>) => void
  onClickCapture?: (event: MouseEvent<HTMLElement>) => void
}

/** Answers whether the thing was recorded: false when it was refused or the question was turned down. */
export type DropHandler = (thing: PictureThing) => boolean | Promise<boolean>

const over = (element: HTMLElement, on: boolean) => {
  if (on) element.setAttribute("data-picture-over", "")
  else element.removeAttribute("data-picture-over")
}

/** Holds the thing of the picture that is on its way to its place in the game. Escape lets it go. */
export function PictureDropProvider({
  onTaken,
  children,
}: {
  onTaken: (thing: PictureThing) => void
  children: ReactNode
}) {
  const [holding, setHolding] = useState<Holding>(null)
  useEffect(() => {
    if (!holding) return
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.stopPropagation()
      setHolding(null)
    }
    window.addEventListener("keydown", key, true)
    return () => window.removeEventListener("keydown", key, true)
  }, [holding])
  const value = useMemo<DropContext>(
    () => ({
      holding,
      hold: (thing, by = "press") => setHolding(thing ? { thing, by } : null),
      taken: onTaken,
    }),
    [holding, onTaken],
  )
  return <Context.Provider value={value}>{children}</Context.Provider>
}

/** The thing held now, and the way to pick one up or let it go. */
export function usePictureHold() {
  const context = useContext(Context)
  return { holding: context?.holding ?? null, hold: context?.hold ?? (() => {}) }
}

/**
 * Makes places of the game take things of the picture: `zone(accepts, onDrop)` gives the props of one place. A place
 * that takes the thing held is framed; a drag is dropped on it, a held thing is put by pressing it, which then does
 * nothing else.
 */
export function usePictureDrop() {
  const context = useContext(Context)
  const holding = context?.holding ?? null
  return (accepts: (thing: PictureThing) => boolean, onDrop: DropHandler): DropZone => {
    if (!context || !holding || !accepts(holding.thing)) return {}
    const { thing } = holding
    const put = async () => {
      context.hold(null)
      if (await onDrop(thing)) context.taken(thing)
    }
    return {
      "data-picture-drop": "ready",
      onDragOver: (event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = "copy"
        over(event.currentTarget, true)
      },
      onDragLeave: (event) => over(event.currentTarget, false),
      onDrop: (event) => {
        event.preventDefault()
        over(event.currentTarget, false)
        void put()
      },
      // A list or a field under the press would open before the click comes.
      onPointerDownCapture: (event) => {
        if (holding.by === "press") event.preventDefault()
      },
      onClickCapture: (event) => {
        event.preventDefault()
        event.stopPropagation()
        void put()
      },
    }
  }
}

/** Where a thing of the picture is dragged from: the data a drag carries, under a type of its own. */
export const PICTURE_DRAG_TYPE = "application/x-aov-picture-thing"
