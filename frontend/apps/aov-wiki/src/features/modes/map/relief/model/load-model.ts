import type { MapContent } from "@aov/ui/lib/battle-map"
import type { Heights } from "../relief-ground"
import type { Model } from "./build-model"

/** Has the model built by a worker, or on the page itself where a worker cannot start. */
export function loadModel(content: MapContent, heights: Heights | null, signal: AbortSignal): Promise<Model | null> {
  const here = () =>
    import("./build-model").then(({ buildModel }) => (signal.aborted ? null : buildModel(content, heights)))
  return new Promise((resolve) => {
    let worker: Worker
    try {
      worker = new Worker(new URL("./model-worker.ts", import.meta.url), { type: "module" })
    } catch {
      resolve(here())
      return
    }
    const end = (model: Model | null | Promise<Model | null>) => {
      worker.terminate()
      resolve(model)
    }
    worker.onmessage = ({ data }: MessageEvent<Model>) => end(data)
    worker.onerror = () => end(here())
    signal.addEventListener("abort", () => end(null), { once: true })
    worker.postMessage({ content, heights })
  })
}
