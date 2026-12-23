import type { SettingsTabKey } from "../../lib/game-settings/settings-types"

/** A line drawing for each tab of the game's Settings menu, on a 24 grid. */
const MARKS: Record<SettingsTabKey, string> = {
  general: "M12 3.5a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM4.5 20.5a7.5 7.5 0 0 1 15 0",
  graphics: "M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6ZM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z",
  controls: "M12 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM12 8.5v6.5M4.5 17.5l7.5 3 7.5-3-7.5-3-7.5 3Z",
  interface: "M4 5h16v14H4zM4 9h16M9 9v10",
  display:
    "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4",
  privacy: "M6.5 11h11v9h-11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2",
  sound: "M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11",
  quickChat: "M4 5.5h16v10H10l-4 3.5v-3.5H4zM8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01",
  network: "M3 9.5a13 13 0 0 1 18 0M6 13a8.5 8.5 0 0 1 12 0M9 16.5a4 4 0 0 1 6 0M12 20h.01",
  networkCheck: "M4 16.5a8 8 0 1 1 16 0M12 16.5l4-5M8 20.5h8",
}

/** The line drawing of a settings tab, in the colour of the text around it. */
export function ChapterMark({ tab, className }: { tab: SettingsTabKey; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={MARKS[tab]} />
    </svg>
  )
}
