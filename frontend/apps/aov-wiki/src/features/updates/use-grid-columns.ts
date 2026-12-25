import { useCallback, useState } from "react"

/**
 * How many columns a grid that fills itself has, to know where each of its lines begins; a list that is no grid at this
 * width is one line without end. Returns the ref of the grid and the number.
 */
export function useGridColumns() {
  const [columns, setColumns] = useState(Infinity)
  const ref = useCallback((grid: HTMLElement | null) => {
    if (!grid) return
    const watch = new ResizeObserver(() => {
      const { display, gridTemplateColumns } = getComputedStyle(grid)
      setColumns(display === "grid" ? gridTemplateColumns.split(" ").length : Infinity)
    })
    watch.observe(grid)
    return () => watch.disconnect()
  }, [])
  return [ref, columns] as const
}
