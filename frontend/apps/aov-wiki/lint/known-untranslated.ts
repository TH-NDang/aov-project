// Interface words that had no English when the rule came, counted per file under src. Each count is lowered as its
// file gets its English; `pnpm lint` fails on a file over its count and on a count above what the file has now, so
// the list only shrinks. Admin's translation page lists the phrases themselves.
export const knownUntranslated: Record<string, number> = {
  "components/wiki-header.tsx": 2,
  "features/modes/guide-ui.tsx": 1,
  "features/modes/guide-units.tsx": 2,
  "features/modes/mode-detail-page.tsx": 1,
  "features/warehouse/warehouse-arcana.tsx": 1,
  "lib/seo/page-meta.ts": 2,
  "lib/warehouse-types.ts": 4,
  "lib/wiki-change-format.ts": 1,
}
