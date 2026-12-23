import type { StorageSummary } from "../../src/features/files/files-api"

const GB = 1_000_000_000

/** Three stores well inside the free tier, with two source files that nothing uses. */
export const storageSummary = (more: Partial<StorageSummary> = {}): StorageSummary => ({
  generatedAt: "2026-12-22T02:50:00Z",
  bytesPerGigabyte: GB,
  freeTier: { storageBytes: 10 * GB, classAOperations: 1_000_000, classBOperations: 10_000_000 },
  prices: { storageUsdPerGigabyteMonth: 0.015, classAUsdPerMillion: 4.5, classBUsdPerMillion: 0.36 },
  thresholds: { warning: 0.7, critical: 0.9 },
  buckets: [
    {
      role: "MEDIA_ASSETS",
      bucket: "media",
      files: 30,
      bytes: 3 * GB,
      orphanFiles: null,
      orphanBytes: null,
      groups: [
        { key: "SIZED_COPIES", files: 20, bytes: GB },
        { key: "HERO_SKIN_ART", files: 10, bytes: 2 * GB },
      ],
    },
    {
      role: "SOURCES",
      bucket: "sources",
      files: 9,
      bytes: 0.9 * GB,
      orphanFiles: 2,
      orphanBytes: 1_300_000,
      groups: [
        { key: "HERO_CAPTURE", files: 9, bytes: 0.9 * GB },
        { key: "ARCHIVE", files: 0, bytes: 0 },
      ],
    },
    {
      role: "STAGING",
      bucket: "staging",
      files: 1,
      bytes: 0.01 * GB,
      orphanFiles: null,
      orphanBytes: null,
      groups: [],
    },
  ],
  storage: { source: "DATABASE", bytes: 3.91 * GB, share: 0.391, level: "OK" },
  operations: {
    source: "ESTIMATE",
    month: "2026-12",
    classA: 61_200,
    classB: 1_284_000,
    classAShare: 0.0612,
    classBShare: 0.1284,
    classALevel: "OK",
    classBLevel: "OK",
  },
  months: [{ month: "2026-12", files: 12, bytes: GB, classA: 0, classB: 0 }],
  cloudflare: { state: "NOT_CONFIGURED", checkedAt: null, buckets: null, operations: null },
  ...more,
})
