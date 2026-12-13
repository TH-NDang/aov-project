// Elements that still had the browser's own title box when the rule came, counted per file under src. Each count is
// lowered as its file moves to the Wiki's tip card; `pnpm lint` fails on a file over its count and on a count above
// what the file has now, so the list only shrinks.
export const knownNativeTitles: Record<string, number> = {
  "components/videos/video-player.tsx": 1,
  "features/modes/builder-parts.tsx": 6,
  "features/modes/guide-builder.tsx": 8,
  "features/modes/guide-filters.tsx": 1,
  "features/modes/guide-lineups.tsx": 8,
  "features/modes/guide-traits.tsx": 2,
  "features/modes/guide-ui.tsx": 2,
  "features/modes/guide-units.tsx": 4,
  "features/modes/lineup-board.tsx": 2,
  "features/modes/map/map-board.tsx": 2,
  "features/modes/map/map-codex.tsx": 2,
  "features/modes/map/map-details.tsx": 1,
  "features/modes/map/map-screen.tsx": 1,
  "features/modes/map/map-tempo.tsx": 1,
  "features/updates/patch-armory.tsx": 2,
  "features/updates/patch-markets.tsx": 1,
  "features/updates/patch-section-bar.tsx": 1,
  "features/warehouse/build/build-arcana.tsx": 2,
}
