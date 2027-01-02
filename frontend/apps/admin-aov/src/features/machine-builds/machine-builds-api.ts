import type { ItemNote, MachineDamage, MachinePlace, MadeBuild } from "@aov/ui/lib/machine-build"
import { backendRequest } from "@/app/auth/session"
import type { Request } from "@/lib/api/publishing-api"

export type ReviewStatus = "WAITING" | "APPROVED" | "REJECTED"

/** One run of the build maker for one version of the game (ADR-103). */
export interface MachineRun {
  id: string
  code: string
  patchVariantId: string
  patchCode: string
  method: string
  madeAt: string
  note: string | null
  waiting: number
  approved: number
  rejected: number
  version: number
}

export interface MachineBuild {
  id: string
  heroId: string
  heroCode: string | null
  damageKind: MachineDamage
  place: MachinePlace
  status: ReviewStatus
  /** The build as it stands, in buying order; `made.picks` keeps what the machine chose. */
  items: string[]
  made: MadeBuild
  note: string | null
  reviewedAt: string | null
  version: number
}

export interface MachineRunDetail {
  run: MachineRun
  /** What the items its builds name do at that version. */
  items: ItemNote[]
  builds: MachineBuild[]
}

export interface MachineRunPage {
  items: MachineRun[]
  page: number
  size: number
  totalElements: number
}

/** What an editor decides about a build. */
export type BuildReview = Pick<MachineBuild, "status" | "items" | "note">

/** The builds a review changed, and the run as it stands after it. */
export type Reviewed = Omit<MachineRunDetail, "items">

export const machineBuildKeys = {
  list: ["machine-builds", "list"] as const,
  detail: (id: string) => ["machine-builds", "detail", id] as const,
}

const PATH = "/admin/machine-build-runs"
/** A run is made a few times per version, so the newest hundred are all a reader goes back to. */
const LIST_SIZE = 100

export function createMachineBuildsApi(request: Request = backendRequest) {
  const send = <T>(path: string, method: "POST" | "PUT", body: unknown) =>
    request<T>(`${PATH}${path}`, { method, body: JSON.stringify(body) })
  return {
    list: (signal?: AbortSignal) => request<MachineRunPage>(`${PATH}?size=${LIST_SIZE}`, { signal }),
    detail: (id: string, signal?: AbortSignal) => request<MachineRunDetail>(`${PATH}/${id}`, { signal }),
    importRun: (body: unknown) => send<MachineRunDetail>("", "POST", body),
    review: (runId: string, { id, version }: MachineBuild, review: BuildReview) =>
      send<Reviewed>(`/${runId}/builds/${id}`, "PUT", { expectedVersion: version, ...review }),
    approve: (runId: string, builds: readonly MachineBuild[]) =>
      send<Reviewed>(`/${runId}/approvals`, "POST", {
        builds: builds.map(({ id, version }) => ({ buildId: id, expectedVersion: version })),
      }),
    remove: (run: MachineRun) =>
      request<void>(`${PATH}/${run.id}?expectedVersion=${run.version}`, { method: "DELETE" }),
  }
}

export const machineBuildsApi = createMachineBuildsApi()
