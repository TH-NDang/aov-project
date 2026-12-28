/** What of the map is seen: the map unit in the middle of the view, and how many pixels a map unit is wide. */
export type Camera = { x: number; y: number; scale: number }
export type View = { width: number; height: number }
export type Bounds = { left: number; top: number; right: number; bottom: number }
/** What covers the edges of the view, so what is shown stands clear of it. */
export type Insets = { top: number; right: number; bottom: number; left: number }

/** As near as the map comes: the outlines have nothing more to show beyond it. */
export const NEAREST = 2.6

/** As far as the map goes: it always covers the whole view. */
export const farthest = (view: View, map: View) => Math.max(view.width / map.width, view.height / map.height)

const between = (value: number, least: number, most: number) =>
  least > most ? (least + most) / 2 : Math.min(most, Math.max(least, value))

/** The same camera kept inside the map. */
export function keptInside(camera: Camera, view: View, map: View): Camera {
  const scale = between(camera.scale, farthest(view, map), NEAREST)
  const [halfWidth, halfHeight] = [view.width / 2 / scale, view.height / 2 / scale]
  return {
    scale,
    x: between(camera.x, halfWidth, map.width - halfWidth),
    y: between(camera.y, halfHeight, map.height - halfHeight),
  }
}

/** The camera that shows a part of the map as large as it fits between the insets. */
export function cameraOn(bounds: Bounds, view: View, insets: Insets): Camera {
  const width = Math.max(1, view.width - insets.left - insets.right)
  const height = Math.max(1, view.height - insets.top - insets.bottom)
  const scale = Math.min(NEAREST, width / (bounds.right - bounds.left), height / (bounds.bottom - bounds.top))
  return {
    scale,
    x: (bounds.left + bounds.right) / 2 + (insets.right - insets.left) / 2 / scale,
    y: (bounds.top + bounds.bottom) / 2 + (insets.bottom - insets.top) / 2 / scale,
  }
}

/** Where a place of the view lies on the map. */
export const mapPlace = (camera: Camera, view: View, x: number, y: number): [number, number] => [
  camera.x + (x - view.width / 2) / camera.scale,
  camera.y + (y - view.height / 2) / camera.scale,
]

/** Where a place of the map stands in the view. */
export const viewPlace = (camera: Camera, view: View, x: number, y: number): [number, number] => [
  (x - camera.x) * camera.scale + view.width / 2,
  (y - camera.y) * camera.scale + view.height / 2,
]

/** The camera `factor` times nearer, with the place under a point of the view staying under it. */
export function nearer(camera: Camera, view: View, map: View, factor: number, x: number, y: number): Camera {
  const scale = between(camera.scale * factor, farthest(view, map), NEAREST)
  const [mapX, mapY] = mapPlace(camera, view, x, y)
  return keptInside(
    { scale, x: mapX - (x - view.width / 2) / scale, y: mapY - (y - view.height / 2) / scale },
    view,
    map,
  )
}

/**
 * A step of the way from one camera to another. The scale changes evenly to the eye, and the place moves so that what
 * the way is centred on stays still: without that, a flight to a far country would drift past it first.
 */
export function cameraBetween(from: Camera, to: Camera, part: number): Camera {
  const scale = from.scale * (to.scale / from.scale) ** part
  const change = 1 / to.scale - 1 / from.scale
  const moved = Math.abs(change * from.scale) < 1e-4 ? part : (1 / scale - 1 / from.scale) / change
  return { scale, x: from.x + (to.x - from.x) * moved, y: from.y + (to.y - from.y) * moved }
}
