// Builds the 3D model away from the page, so the page keeps scrolling while the stones are cut.

import type { MapContent } from "@aov/ui/lib/battle-map"
import type { Heights } from "../relief-ground"
import { buildModel } from "./build-model"

self.onmessage = ({ data }: MessageEvent<{ content: MapContent; heights: Heights | null }>) => {
  const model = buildModel(data.content, data.heights)
  const { drawn, things, grass, figures } = model
  const ground = drawn
    ? [drawn.fields.ground.buffer, drawn.fields.places.buffer, drawn.land.points.buffer, drawn.land.triangles.buffer]
    : []
  self.postMessage(model, {
    transfer: [
      ...ground,
      ...[things, grass, ...figures.map((figure) => figure.things)].flatMap(({ points, triangles }) => [
        points,
        triangles.buffer,
      ]),
    ],
  })
}
