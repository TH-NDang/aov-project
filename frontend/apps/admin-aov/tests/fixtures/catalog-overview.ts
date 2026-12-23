import type { PublicationOverview } from "../../src/features/publishing/api/publication-overview"

export const catalogOverview: PublicationOverview = {
  asOf: "1999-01-01T00:00:00Z",
  rulesets: [
    { id: "standard", code: "aov-standard", description: "Shared gameplay" },
    { id: "alternate", code: "alternate", description: "Alternate gameplay" },
  ],
  markets: [],
  assignments: [],
  seasonSchedules: [],
  seasons: [
    { id: "season-old", code: "s3", displayName: "S3", ordinal: 3 },
    { id: "season-new", code: "s4", displayName: "S4", ordinal: 4 },
  ],
  variants: [
    {
      id: "patch-old",
      patchId: "patch-1",
      patchCode: "old-season-patch",
      rulesetId: "standard",
      rulesetOrdinal: 1,
      seasonId: "season-old",
      status: "PUBLISHED",
    },
    {
      id: "patch-early",
      patchId: "patch-2",
      patchCode: "early-season-patch",
      rulesetId: "standard",
      rulesetOrdinal: 2,
      seasonId: "season-new",
      status: "PUBLISHED",
    },
    {
      id: "patch-current",
      patchId: "patch-3",
      patchCode: "current-patch",
      rulesetId: "standard",
      rulesetOrdinal: 3,
      seasonId: "season-new",
      status: "PUBLISHED",
    },
    {
      id: "patch-future",
      patchId: "patch-4",
      patchCode: "unconfirmed-future-patch",
      rulesetId: "standard",
      rulesetOrdinal: 4,
      seasonId: "season-new",
      status: "DRAFT",
    },
  ],
  releases: [],
}
