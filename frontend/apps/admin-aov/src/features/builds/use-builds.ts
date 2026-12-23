import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { fileKeys } from "../files/files-api"
import {
  buildKeys,
  buildsApi,
  fetchCaptureSets,
  type CaptureDetail,
  type CaptureImage,
  type CapturePage,
  type CaptureSummary,
  type Reviewed,
} from "./builds-api"
import { addCapturePictures } from "./build-image"
import { draftOf, reviewBodyOf, type BuildDraft } from "./builds-model"

export function useBuildCaptures(enabled = true) {
  return useQuery({ queryKey: buildKeys.list, queryFn: ({ signal }) => buildsApi.list(signal), enabled })
}

export function useBuildCapture(id: string | null | undefined) {
  return useQuery({
    queryKey: buildKeys.detail(id ?? ""),
    queryFn: ({ signal }) => buildsApi.detail(id!, signal),
    enabled: !!id,
    staleTime: 60_000,
  })
}

export function useCaptureSets() {
  return useQuery({ queryKey: buildKeys.captureSets, queryFn: () => fetchCaptureSets() })
}

function patchSummary(client: ReturnType<typeof useQueryClient>, summary: CaptureSummary) {
  client.setQueryData<CapturePage>(buildKeys.list, (page) =>
    page ? { ...page, items: page.items.map((item) => (item.id === summary.id ? summary : item)) } : page,
  )
  client.setQueryData<CaptureDetail>(buildKeys.detail(summary.id), (detail) =>
    detail ? { ...detail, ...summary } : detail,
  )
}

/** Puts a saved build in its capture; a screenshot it now points at joins the capture's screenshots. */
function applyReviewed(
  client: ReturnType<typeof useQueryClient>,
  captureId: string,
  { build, capture }: Reviewed,
  image?: CaptureImage | null,
) {
  client.setQueryData<CaptureDetail>(buildKeys.detail(captureId), (detail) =>
    detail
      ? {
          ...detail,
          images:
            image && !detail.images.some((entry) => entry.imageId === image.imageId)
              ? [...detail.images, image]
              : detail.images,
          heroes: detail.heroes.map((hero) => ({
            ...hero,
            builds: hero.builds.map((item) => (item.id === build.id ? build : item)),
          })),
        }
      : detail,
  )
  patchSummary(client, capture)
}

/** A build as it was last read or saved, so a change never starts from what the screen showed a moment ago. */
function buildIn(client: ReturnType<typeof useQueryClient>, captureId: string, id: string) {
  const detail = client.getQueryData<CaptureDetail>(buildKeys.detail(captureId))
  const build = detail?.heroes.flatMap((hero) => hero.builds).find((entry) => entry.id === id)
  if (!build) throw new Error("Không tìm thấy bộ này trong lần chụp.")
  return build
}

/** A change of some builds, worked out from what each holds when its turn to be saved comes. */
export interface BuildEdit {
  ids: string[]
  to: (draft: BuildDraft, id: string) => BuildDraft
}

/**
 * Saves changed builds one after another, each shown as soon as the server has it. Changes made in quick succession
 * wait for each other, so a later one builds on the earlier. Answers with what the builds held before.
 */
export function useSaveBuilds(captureId: string) {
  const client = useQueryClient()
  return useMutation({
    scope: { id: `build-capture-${captureId}` },
    mutationFn: async ({ ids, to }: BuildEdit) => {
      const before = new Map<string, BuildDraft>()
      for (const id of ids) {
        const build = buildIn(client, captureId, id)
        const draft = draftOf(build)
        applyReviewed(client, captureId, await buildsApi.review(captureId, id, reviewBodyOf(build, to(draft, id))))
        before.set(id, draft)
      }
      return before
    },
    // Someone else changed the build meanwhile, or the capture went: the page shows what the server has.
    onError: () => client.invalidateQueries({ queryKey: buildKeys.detail(captureId) }),
  })
}

/**
 * Points a build at another screenshot, or at none. The upload step runs first and hands over the stored screenshot,
 * so a failed upload never touches the build.
 */
export function useChangeBuildImage(captureId: string) {
  const client = useQueryClient()
  return useMutation({
    scope: { id: `build-capture-${captureId}` },
    mutationFn: async ({ buildId, image }: { buildId: string; image: (() => Promise<CaptureImage>) | null }) => {
      const stored = image ? await image() : null
      const reviewed = await buildsApi.changeImage(captureId, buildId, {
        expectedVersion: buildIn(client, captureId, buildId).version,
        image: stored && { ...stored, layout: "PREPARE" },
      })
      return { reviewed, stored }
    },
    // The progress line of the pictures says what went wrong.
    meta: { silent: true },
    onSuccess: ({ reviewed, stored }) => {
      applyReviewed(client, captureId, reviewed, stored)
      // The picture may be one the build already named and nobody had stored.
      if (stored) void client.invalidateQueries({ queryKey: fileKeys.link(stored.imageId) })
    },
  })
}

/** Stores the screenshots of a capture that nobody put in the source files yet; each finds its builds by its bytes. */
export function useAddPictures(capture: CaptureDetail) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ files, onStep }: { files: File[]; onStep: (done: number) => void }) =>
      addCapturePictures({ capture, files, onStep }),
    meta: { silent: true },
    onSettled: () => client.invalidateQueries({ queryKey: fileKeys.anyLink }),
  })
}

export function useCaptureActions() {
  const client = useQueryClient()
  const confirm = useMutation({
    mutationFn: (capture: CaptureSummary) => buildsApi.confirm(capture),
    onSuccess: (summary) => patchSummary(client, summary),
  })
  const remove = useMutation({
    mutationFn: (capture: CaptureSummary) => buildsApi.remove(capture),
    onSuccess: (_, capture) => {
      client.removeQueries({ queryKey: buildKeys.detail(capture.id) })
      return client.invalidateQueries({ queryKey: buildKeys.list })
    },
  })
  const importSet = useMutation({
    mutationFn: (body: unknown) => buildsApi.importCapture(body),
    // The import dialog shows a failure next to the set; the shared toast stays quiet.
    meta: { silent: true },
    onSuccess: (detail) => {
      client.setQueryData(buildKeys.detail(detail.id), detail)
      return client.invalidateQueries({ queryKey: buildKeys.list })
    },
  })
  return { confirm, remove, importSet }
}
