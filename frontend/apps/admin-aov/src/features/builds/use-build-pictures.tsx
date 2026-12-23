import { useRef } from "react"
import { toast } from "sonner"
import { errorMessage } from "@/lib/api/errors"
import { formatNumber } from "@/lib/text"
import { BUILD_IMAGE_ACCEPT, uploadBuildImage } from "./build-image"
import type { Build, BuildHero, CaptureDetail } from "./builds-api"
import { useAddPictures, useChangeBuildImage } from "./use-builds"

const TOAST = "build-pictures"

/** The build a picture is picked for, when it is for one. */
export interface PictureOf {
  hero: BuildHero
  build: Build
}

/**
 * Puts screenshots to the builds of a capture. Each picked file finds its builds by its bytes, so all of a capture's can
 * be picked at once; a single one the capture does not know takes the place of the picture of the build it was picked
 * for.
 */
export function useBuildPictures(capture: CaptureDetail) {
  const store = useAddPictures(capture)
  const change = useChangeBuildImage(capture.id)
  const field = useRef<HTMLInputElement>(null)
  const target = useRef<PictureOf | undefined>(undefined)

  const point = ({ build }: PictureOf, image: Parameters<typeof change.mutate>[0]["image"], done: string) => {
    const before = capture.images.find((entry) => entry.imageId === build.imageId)
    change.mutate(
      { buildId: build.id, image },
      {
        onSuccess: () =>
          toast.success(done, {
            id: TOAST,
            action: {
              label: "Hoàn tác",
              onClick: () => change.mutate({ buildId: build.id, image: before ? async () => before : null }),
            },
          }),
        onError: (error) => toast.error(errorMessage(error), { id: TOAST }),
      },
    )
  }

  const add = (files: File[], of?: PictureOf) => {
    if (!files.length || store.isPending) return
    const step = (done: number) =>
      toast.loading(files.length > 1 ? `Đang thêm ảnh ${done}/${files.length}` : "Đang thêm ảnh", { id: TOAST })
    step(0)
    store.mutate(
      { files, onStep: step },
      {
        onSuccess: ({ added, strangers }) => {
          if (of && files.length === 1 && strangers.length)
            return point(
              of,
              () =>
                uploadBuildImage({ capture, heroCode: of.hero.heroCode, position: of.build.position, file: files[0]! }),
              `Đã thay ảnh của Bộ ${of.build.position}`,
            )
          const rest = strangers.length ? `${formatNumber(strangers.length)} ảnh không thuộc lần chụp này` : undefined
          if (added) toast.success(`Đã thêm ${formatNumber(added)} ảnh`, { id: TOAST, description: rest })
          else toast.info(rest ?? "Những ảnh này đã có sẵn", { id: TOAST })
        },
        onError: (error) => toast.error(errorMessage(error), { id: TOAST }),
      },
    )
  }

  return {
    busy: store.isPending || change.isPending,
    add,
    remove: (of: PictureOf) => point(of, null, `Đã bỏ ảnh của Bộ ${of.build.position}`),
    pick: (of?: PictureOf) => {
      target.current = of
      field.current?.click()
    },
    /** The file field the buttons open; it stands once on the page. */
    field: (
      <input
        ref={field}
        type="file"
        multiple
        accept={BUILD_IMAGE_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-label="Ảnh gốc của lần chụp"
        onChange={(event) => {
          add([...(event.target.files ?? [])], target.current)
          event.target.value = ""
        }}
      />
    ),
  }
}

export type BuildPictures = ReturnType<typeof useBuildPictures>
