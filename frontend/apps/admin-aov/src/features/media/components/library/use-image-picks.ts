import { useCallback, useMemo, useRef, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { readAllImages, type ImageFilter, type LibraryImage } from "../../api/image-library-api"
import { needsSource } from "../../model/image-library"

export type ImagePicks = ReturnType<typeof useImagePicks>

/** The images chosen for one source, of those that lack one. */
export function useImagePicks(images: readonly LibraryImage[], filter: ImageFilter) {
  const [chosen, setChosen] = useState<ReadonlyMap<string, LibraryImage>>(() => new Map())
  const anchor = useRef<string | null>(null)
  const all = useMutation({
    mutationFn: readAllImages,
    onSuccess: (every) => setChosen(new Map(every.filter(needsSource).map((image) => [image.id, image]))),
  })
  const clear = useCallback(() => {
    anchor.current = null
    setChosen(new Map())
  }, [])

  const toggle = (image: LibraryImage, range: boolean) => {
    const next = new Map(chosen)
    const from = range ? images.findIndex(({ id }) => id === anchor.current) : -1
    const to = images.findIndex(({ id }) => id === image.id)
    if (from >= 0 && to >= 0)
      images
        .slice(Math.min(from, to), Math.max(from, to) + 1)
        .filter(needsSource)
        .forEach((between) => next.set(between.id, between))
    else if (!next.delete(image.id)) next.set(image.id, image)
    anchor.current = image.id
    setChosen(next)
  }
  const drop = (ids: ReadonlySet<string>) => setChosen((now) => new Map([...now].filter(([id]) => !ids.has(id))))
  const ids = useMemo(() => new Set(chosen.keys()), [chosen])
  return {
    ids,
    images: useMemo(() => [...chosen.values()], [chosen]),
    size: chosen.size,
    reading: all.isPending,
    toggle,
    takeAll: () => all.mutate(filter),
    drop,
    clear,
  }
}
