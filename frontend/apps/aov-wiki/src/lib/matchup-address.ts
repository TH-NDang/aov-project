/** The page of how heroes stand to each other (ADR-099): the ranking, or one hero between its two sides. */
export const matchupsPath = (heroCode?: string | null) =>
  heroCode ? `/matchups/${encodeURIComponent(heroCode)}` : "/matchups"
