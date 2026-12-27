import "./map-page.css"

/** How many rows the groups of the list beside the board have as it opens (map-layers.tsx). */
const ROWS = [4, 6, 6, 0]

/**
 * The map page before its map is here: the board, the list beside it and the match under it in their own places, so
 * nothing moves when they come. It ships with the app and also stands in for the page's own file.
 */
export function MapSkeleton() {
  return (
    <div className="wiki-map-page" aria-busy="true">
      <div className="wiki-map-waiting-head">
        <i />
        <i />
      </div>
      <div className="wiki-map-waiting">
        <div className="wiki-map-waiting-list">
          {ROWS.map((rows, group) => (
            <div key={group}>
              {Array.from({ length: rows + 1 }, (_, row) => (
                <i key={row} />
              ))}
            </div>
          ))}
        </div>
        <div className="wiki-map-waiting-board" />
        <div className="wiki-map-waiting-match">
          <i />
          <i />
        </div>
      </div>
    </div>
  )
}
