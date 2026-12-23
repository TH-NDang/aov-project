import { backendRequest } from "@/app/auth/session"
import { RELEASE_REGION } from "@/features/publishing/model/release-dates"
import type { ReleaseRow } from "@/features/release-dates/release-dates-model"
import { createPublishingApi } from "@/lib/api/publishing-api"
import { writeEach } from "./write-each"

const publishing = createPublishingApi(backendRequest)

/** Marks dates as checked against their sources; taking it back lets them wait again. */
export const approveDates = (rows: readonly ReleaseRow[], api: Pick<typeof publishing, "reviewRelease"> = publishing) =>
  writeEach(rows, async ({ heroId, skinKey, release }) => {
    const reviewed = await api.reviewRelease(heroId, skinKey, RELEASE_REGION, true, release!.version)
    return () => api.reviewRelease(heroId, skinKey, RELEASE_REGION, false, reviewed.version)
  })
