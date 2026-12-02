import type { Map as MapLibreMap, MapOptions } from "maplibre-gl";
import { BoundaryLevel } from "@/lib/domain/enums";
import { OFF_SEASON_COLOR } from "@/lib/domain/scales";
import { EXTRUSION_HOVER_LIFT, EXTRUSION_PLINTH_HEIGHT, EXTRUSION_TRANSITION_MS, FILL_TRANSITION_MS } from "../constants";
import { BOUNDARIES, MAP_UNITS, RELIEF_UNITS, RIVERS } from "./mapData";

export type StyleSpecification = Exclude<MapOptions["style"], string | undefined>;
type LayerSpecification = StyleSpecification["layers"][number];
type FilterSpecification = Parameters<MapLibreMap["setFilter"]>[1];
type FillColor = NonNullable<NonNullable<Extract<LayerSpecification, { type: "fill" }>["paint"]>["fill-color"]>;
type ExtrusionHeight = NonNullable<
  NonNullable<Extract<LayerSpecification, { type: "fill-extrusion" }>["paint"]>["fill-extrusion-height"]
>;

/** WebGL cannot read CSS variables, so the map colours mirror `styles/tokens.css`. */
const MAP_COLORS = {
  river: "#4f97c7",
  boundary: "rgba(15,27,36,0.30)",
  boundaryFaint: "rgba(15,27,36,0.14)",
  boundaryStrong: "rgba(15,27,36,0.55)",
  shadow: "#0f1b24",
  ink: "#0f1b24",
  white: "#ffffff",
} as const;

export const SOURCE = { units: "units", relief: "relief", boundaries: "boundaries", rivers: "rivers" } as const;
export const LAYER = {
  shadow: "delta-shadow",
  fill: "unit-fill",
  extrusion: "unit-extrusion",
  hover: "unit-hover",
  legacyLines: "boundary-legacy",
  mergedLines: "boundary-merged",
  outline: "boundary-outline",
  rivers: "rivers",
  selectedCasing: "unit-selected-casing",
  selected: "unit-selected",
} as const;

/** Layers drawn only in the flat view; the 3D view replaces them with the extruded blocks. */
export const FLAT_LAYERS: readonly string[] = [
  LAYER.shadow, LAYER.fill, LAYER.rivers, LAYER.legacyLines, LAYER.mergedLines, LAYER.outline,
  LAYER.hover, LAYER.selectedCasing, LAYER.selected,
];
export const RELIEF_LAYERS: readonly string[] = [LAYER.extrusion];

const IS_HOVERED = ["boolean", ["feature-state", "hover"], false];

/**
 * The map style: only the delta provinces on a transparent canvas (the page paints the backdrop), with no
 * external basemap. A soft offset copy of the delta acts as a drop shadow in the flat view; in the 3D view each
 * unit becomes a block lit from the upper left.
 */
export function buildMapStyle(level: BoundaryLevel, is3d: boolean): StyleSpecification {
  const flat = is3d ? "none" : "visible";
  const relief = is3d ? "visible" : "none";
  return {
    version: 8,
    light: { anchor: "viewport", color: MAP_COLORS.white, intensity: 0.32, position: [1.3, 210, 40] },
    sources: {
      [SOURCE.units]: { type: "geojson", data: MAP_UNITS[level], promoteId: "id" },
      [SOURCE.relief]: { type: "geojson", data: RELIEF_UNITS[level], promoteId: "id" },
      [SOURCE.boundaries]: { type: "geojson", data: BOUNDARIES },
      [SOURCE.rivers]: { type: "geojson", data: RIVERS },
    },
    layers: [
      {
        id: LAYER.shadow, type: "fill", source: SOURCE.units, layout: { visibility: flat },
        paint: { "fill-color": MAP_COLORS.shadow, "fill-opacity": 0.16, "fill-translate": [0, 8], "fill-translate-anchor": "viewport" },
      },
      {
        id: LAYER.fill, type: "fill", source: SOURCE.units, layout: { visibility: flat },
        paint: {
          "fill-color": OFF_SEASON_COLOR,
          "fill-color-transition": { duration: FILL_TRANSITION_MS, delay: 0 },
          "fill-opacity": ["case", IS_HOVERED, 0.9, 1],
          "fill-opacity-transition": { duration: 150, delay: 0 },
        },
      },
      {
        id: LAYER.extrusion, type: "fill-extrusion", source: SOURCE.relief, layout: { visibility: relief },
        paint: {
          "fill-extrusion-color": OFF_SEASON_COLOR,
          "fill-extrusion-color-transition": { duration: FILL_TRANSITION_MS, delay: 0 },
          "fill-extrusion-height": EXTRUSION_PLINTH_HEIGHT,
          "fill-extrusion-height-transition": { duration: EXTRUSION_TRANSITION_MS, delay: 0 },
          "fill-extrusion-base": 0,
          "fill-extrusion-opacity": 1,
          "fill-extrusion-vertical-gradient": true,
        },
      },
      {
        id: LAYER.rivers, type: "line", source: SOURCE.rivers, layout: { visibility: flat, "line-cap": "round", "line-join": "round" },
        paint: { "line-color": MAP_COLORS.river, "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.9, 10, 2.4], "line-opacity": 0.85 },
      },
      {
        id: LAYER.legacyLines, type: "line", source: SOURCE.boundaries, filter: ["==", ["get", "kind"], "legacy"],
        layout: { visibility: flat }, paint: { "line-color": MAP_COLORS.boundary, "line-width": 0.9 },
      },
      {
        id: LAYER.mergedLines, type: "line", source: SOURCE.boundaries, filter: ["==", ["get", "kind"], "merged"],
        layout: { visibility: flat }, paint: { "line-color": MAP_COLORS.boundary, "line-width": 1 },
      },
      {
        id: LAYER.outline, type: "line", source: SOURCE.boundaries, filter: ["==", ["get", "kind"], "outline"],
        layout: { visibility: flat }, paint: { "line-color": MAP_COLORS.boundaryStrong, "line-width": 1.2 },
      },
      {
        id: LAYER.hover, type: "line", source: SOURCE.units, layout: { visibility: flat },
        paint: { "line-color": MAP_COLORS.ink, "line-width": ["case", IS_HOVERED, 1.8, 0] },
      },
      {
        id: LAYER.selectedCasing, type: "line", source: SOURCE.units, filter: ["==", ["get", "id"], ""],
        layout: { visibility: flat, "line-join": "round" }, paint: { "line-color": MAP_COLORS.white, "line-width": 6 },
      },
      {
        id: LAYER.selected, type: "line", source: SOURCE.units, filter: ["==", ["get", "id"], ""],
        layout: { visibility: flat, "line-join": "round" }, paint: { "line-color": MAP_COLORS.ink, "line-width": 2.4 },
      },
    ] as LayerSpecification[],
  };
}

/** `match` expression that fills each unit with its own colour; changing it animates through the colour transition. */
export function fillColorExpression(colors: Readonly<Record<string, string>>): FillColor {
  const [first, ...rest] = Object.entries(colors);
  if (!first) return OFF_SEASON_COLOR;
  return ["match", ["get", "id"], first[0], first[1], ...rest.flat(), OFF_SEASON_COLOR];
}

/**
 * Block height of each unit in metres, plus a small lift while hovered. Heights come from a `match` expression
 * so a change of month, horizon or layer animates through the height transition.
 */
export function extrusionHeightExpression(heights: Readonly<Record<string, number>>): ExtrusionHeight {
  const [first, ...rest] = Object.entries(heights);
  if (!first) return ["+", EXTRUSION_PLINTH_HEIGHT, ["case", ["boolean", ["feature-state", "hover"], false], EXTRUSION_HOVER_LIFT, 0]];
  return [
    "+",
    ["match", ["get", "id"], first[0], first[1], ...rest.flat(), EXTRUSION_PLINTH_HEIGHT],
    ["case", ["boolean", ["feature-state", "hover"], false], EXTRUSION_HOVER_LIFT, 0],
  ];
}

/** Filter selecting a single unit, or none when `id` is undefined. */
export function unitFilter(id: string | undefined): FilterSpecification {
  return ["==", ["get", "id"], id ?? ""];
}

/** Legacy boundaries are drawn faint when the merged 2025 provinces are shown, and vice versa. */
export function boundaryPaint(level: BoundaryLevel): { legacy: string; merged: string } {
  return level === BoundaryLevel.Legacy
    ? { legacy: MAP_COLORS.boundary, merged: MAP_COLORS.boundary }
    : { legacy: MAP_COLORS.boundaryFaint, merged: MAP_COLORS.boundaryStrong };
}
