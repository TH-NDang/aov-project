import { useLayoutEffect, useState, type RefObject } from "react"
import {
  routeItemWires,
  straightenWire,
  type CardRect,
  type Point,
  type selectedItemEdges,
} from "@aov/ui/lib/item-graph"
import type { ItemShopLayout } from "@aov/ui/lib/item-shop-layout"
import { warehouseName } from "@aov/ui/lib/warehouse-content"
import { useWarehouseText } from "../warehouse-view"
import { portInset, portRadius, type Entry } from "./shop-geometry"
import type { ShopConnections } from "./use-shop-connections"

type Edge = ReturnType<typeof selectedItemEdges>[number]
export type RecipeWire = { key: string; d: string; points: Point[]; label: string; to: string; direct: boolean }

/** The rhythm of an indirect wire's dashes: a dash, then a gap. */
const DASH = 6,
  GAP = 5

/**
 * An indirect wire as one dashed line per straight run, each dashed in step with the board rather than with its own
 * start, so two wires that share a run lay their dashes on the same spots and the run reads as one clean dashed line.
 * The last few pixels run in the wire's own direction to carry the arrowhead.
 */
function DashedWire({ points, marker }: { points: Point[]; marker: string }) {
  const runs = points.slice(1).map((end, index) => {
    const start = points[index]!
    const horizontal = start.y === end.y
    const from = horizontal ? Math.min(start.x, end.x) : Math.min(start.y, end.y)
    return { start, end, horizontal, offset: ((from % (DASH + GAP)) + DASH + GAP) % (DASH + GAP) }
  })
  const last = points.at(-1)!,
    before = points.at(-2) ?? last
  const length = Math.hypot(last.x - before.x, last.y - before.y) || 1
  const tip = Math.min(4, length)
  const head = {
    x: last.x - ((last.x - before.x) / length) * tip,
    y: last.y - ((last.y - before.y) / length) * tip,
  }
  return (
    <>
      {runs.map(({ start, end, horizontal, offset }, index) => {
        const [a, b] = horizontal
          ? start.x <= end.x
            ? [start, end]
            : [end, start]
          : start.y <= end.y
            ? [start, end]
            : [end, start]
        return (
          <line
            key={index}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke="currentColor"
            strokeWidth={1.6}
            strokeDasharray={`${DASH} ${GAP}`}
            strokeDashoffset={offset}
          />
        )
      })}
      <path
        d={`M${head.x},${head.y} L${last.x},${last.y}`}
        stroke="currentColor"
        strokeWidth={1.6}
        markerEnd={`url(#${marker})`}
      />
    </>
  )
}

/**
 * Where a card lies on the board as it is laid out, whatever moves it for the moment: a column that slides in is
 * already measured at the place it comes to rest, so its wires never aim at a card in passing.
 */
function placeOnBoard(card: HTMLElement, board: HTMLElement): CardRect {
  let left = 0
  let top = 0
  for (let part: HTMLElement | null = card; part && part !== board; part = part.offsetParent as HTMLElement | null) {
    left += part.offsetLeft
    top += part.offsetTop
    if (part !== card) {
      left += part.clientLeft
      top += part.clientTop
    }
  }
  return { left, right: left + card.offsetWidth, top, bottom: top + card.offsetHeight }
}

/**
 * The wires of the selected item's recipe, routed between the cards as the board lays them out, and measured again
 * when a card or the board changes size, or when the cards move. The wires from one card are routed as one tree in that
 * card's own lane, so they share one line that branches; wires into one card meet in its lane, a true merge. Different
 * cards keep different lanes, so no shared line suggests a recipe that does not exist.
 */
export function useRecipeWires({
  canvas,
  edges,
  byId,
  locale,
  placements,
  external,
  extraRows,
  ports,
  onReset,
}: {
  canvas: RefObject<HTMLDivElement | null>
  edges: Edge[]
  byId: Map<string, Entry>
  locale: string
  placements: ItemShopLayout["placements"]
  external: ItemShopLayout["external"]
  extraRows: number
  /** The cards carry the dots that links are drawn from, so the wires end at those; without them, at the cards' edges. */
  ports: boolean
  /** Runs when the board is laid out again, which ends any link being dragged. */
  onReset: () => void
}) {
  const [paths, setPaths] = useState<RecipeWire[]>([])
  useLayoutEffect(() => {
    const element = canvas.current
    if (!element) return
    const reach = ports ? portInset - portRadius : 0
    if (!edges.length) {
      setPaths((previous) => (previous.length ? [] : previous))
      return
    }
    let frame = 0
    let previousGeometry = ""
    function measure() {
      if (!element) return
      const nodes = [...element.querySelectorAll<HTMLElement>("[data-item-node]")]
      const rects = nodes.map((node) => placeOnBoard(node, element))
      const geometry = JSON.stringify(rects)
      if (geometry === previousGeometry) return
      previousGeometry = geometry
      const map = new Map<string, CardRect>()
      nodes.forEach((node, i) => {
        if (!map.has(node.dataset.itemNode!)) map.set(node.dataset.itemNode!, rects[i])
      })
      const routes = new Map<Edge, Point[] | null>()
      for (const [lane, from] of [...new Set(edges.map((edge) => edge.from))].entries()) {
        const source = map.get(from)
        const outgoing = edges.filter((edge) => edge.from === from && map.has(edge.to))
        if (!source || !outgoing.length) continue
        const routed = routeItemWires(
          source,
          outgoing.map((edge) => ({ card: map.get(edge.to)!, lane: 0 })),
          rects,
          lane,
        )
        outgoing.forEach((edge, index) => routes.set(edge, routed[index]))
      }
      setPaths(
        edges.flatMap((edge) => {
          const source = map.get(edge.from),
            target = map.get(edge.to),
            route = routes.get(edge)
          if (!source || !target || !route) return []
          const points = straightenWire([
            { x: source.right - reach, y: (source.top + source.bottom) / 2 },
            ...route,
            { x: target.left + reach, y: (target.top + target.bottom) / 2 },
          ])
          return points
            ? [
                {
                  key: `${edge.from}:${edge.to}`,
                  to: edge.to,
                  direct: edge.direct,
                  points,
                  d: points.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" "),
                  label: `${warehouseName(byId.get(edge.from)!, locale)} ×${edge.quantity} → ${warehouseName(byId.get(edge.to)!, locale)}`,
                },
              ]
            : []
        }),
      )
    }
    const resize = new ResizeObserver(() => {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0
          measure()
        })
    })
    resize.observe(element)
    element.querySelectorAll("[data-item-node]").forEach((node) => resize.observe(node))
    measure()
    return () => {
      resize.disconnect()
      cancelAnimationFrame(frame)
      onReset()
    }
  }, [canvas, placements, external, edges, byId, locale, extraRows, ports, onReset])
  return paths
}

/** The wires over the board, each one a button to the item it leads to, and the link being dragged. */
export function RecipeWires({
  paths,
  marker,
  preview,
  onFocus,
}: {
  paths: RecipeWire[]
  /** The id of the arrowhead, unique on the page. */
  marker: string
  preview: ShopConnections["preview"]
  onFocus: (id: string) => void
}) {
  const t = useWarehouseText()
  return (
    <svg
      className="pointer-events-none absolute inset-0 z-10 size-full"
      aria-label={t("Đường ghép của trang bị được chọn", "Recipe links of the selected item")}
    >
      <defs>
        <marker
          id={marker}
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="10"
          markerHeight="10"
          markerUnits="userSpaceOnUse"
          orient="auto"
        >
          <path d="M0 0 L10 5 L0 10 Z" fill="context-stroke" />
        </marker>
      </defs>
      <g aria-hidden="true" fill="none" stroke="var(--background)" strokeWidth="7" strokeLinejoin="round">
        {paths.map((path) => (
          <path key={path.key} d={path.d} data-recipe-halo="" />
        ))}
      </g>
      {/*
        Each kind is one layer, so wires that share a stretch draw it once rather than darkening where they overlap.
        Indirect wires are thin and dashed, each run dashed in step with the board (DashedWire), so wires that overlap
        keep one clean rhythm instead of breaking each other up.
        A page may colour each kind through --recipe-wire-direct and --recipe-wire-indirect; both default to the primary.
      */}
      {[false, true].map((direct) => (
        <g
          key={String(direct)}
          className={
            direct
              ? "text-[var(--recipe-wire-direct,var(--primary))]"
              : "text-[var(--recipe-wire-indirect,var(--primary))]"
          }
          opacity={direct ? 1 : 0.65}
          aria-hidden="true"
        >
          {paths
            .filter((path) => path.direct === direct)
            .map((path) =>
              direct ? (
                <path
                  key={path.key}
                  d={path.d}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={3.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  markerEnd={`url(#${marker})`}
                  // One unit from end to end, so a page can draw a wire of any length in with one animation.
                  pathLength={1}
                  data-recipe-line="direct"
                />
              ) : (
                <g key={path.key} fill="none" data-recipe-line="indirect">
                  <DashedWire points={path.points} marker={marker} />
                </g>
              ),
            )}
        </g>
      ))}
      {paths.map((path) => (
        <g key={path.key}>
          <path
            d={path.d}
            fill="none"
            stroke="transparent"
            strokeWidth="12"
            className="pointer-events-auto cursor-pointer"
            role="button"
            tabIndex={0}
            aria-label={path.label}
            onClick={() => onFocus(path.to)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault()
                onFocus(path.to)
              }
            }}
          >
            <title>{path.label}</title>
          </path>
        </g>
      ))}
      <g ref={preview.group} visibility="hidden" aria-hidden="true" className="text-primary">
        <path ref={preview.halo} fill="none" stroke="var(--background)" strokeWidth="7" />
        <path
          ref={preview.wire}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          markerEnd={`url(#${marker})`}
        />
        <circle ref={preview.tip} fill="var(--background)" stroke="currentColor" strokeWidth="2" />
      </g>
    </svg>
  )
}
