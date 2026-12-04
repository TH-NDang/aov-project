// Interface words that had no English when the rule came, counted per file under src. Each count is lowered as its
// file gets its English; `pnpm lint` fails on a file over its count and on a count above what the file has now, so
// the list only shrinks. Admin's translation page lists the phrases themselves.
export const knownUntranslated: Record<string, number> = {
  "components/account/account-profile.tsx": 1,
  "components/public-competitions.tsx": 1,
  "features/community/components/community-directory.tsx": 1,
  "features/community/components/profile-socials.tsx": 2,
  "features/tournaments/components/circuit-section.tsx": 2,
  "features/tournaments/components/club-picks.tsx": 1,
  "features/tournaments/components/club-row.tsx": 1,
  "features/tournaments/components/hero-turns.tsx": 2,
  "features/tournaments/components/schedule-controls.tsx": 1,
  "features/tournaments/pages/match-page.tsx": 1,
  "lib/meetings-words.ts": 1,
  "lib/question-words.ts": 1,
  "lib/standing-reasons.ts": 7,
  "lib/standing-words.ts": 1,
}
