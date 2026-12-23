// Builds the 3D model away from the page, so the page keeps scrolling while the stones are cut.

import type { MapContent } from "@aov/ui/lib/battle-map"
import { buildModel } from "./build-model"

self.onmessage = ({ data }: MessageEvent<MapContent>) => {
  const model = buildModel(data)
  const { fields, land, things } = model
  self.postMessage(model, {
    transfer: [
      fields.ground.buffer,
      fields.places.buffer,
      land.points.buffer,
      land.triangles.buffer,
      things.points,
      things.triangles.buffer,
    ],
  })
}
