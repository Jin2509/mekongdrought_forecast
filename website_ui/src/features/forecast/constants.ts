/** MapLibre web worker copied into public/ by `scripts/copy-map-worker.ts`; keep the version in sync with package.json. */
export const MAP_WORKER_URL = "/vendor/maplibre-gl-worker-6.16.0.mjs";

/**
 * Extra room, in degrees, around the delta that the map may be panned into. It must exceed the area hidden
 * under the side panel and the tilt of the 3D view, otherwise the bounds constraint stops the camera from
 * centring the delta.
 */
export const MAP_PAN_MARGIN_DEGREES = 3;
/** How far below the initial "whole delta" zoom the user may zoom out. */
export const MAP_ZOOM_OUT_ALLOWANCE = 0.6;
export const MAP_MAX_ZOOM = 10;
/** Closest zoom used when framing a single province. */
export const MAP_FOCUS_MAX_ZOOM = 8.2;
/** Below this zoom only province names are shown on the map; values appear on hover, on selection, or when zoomed in. */
export const MAP_VALUE_LABEL_MIN_ZOOM = 8;
/** Minimum gap in pixels between two visible map labels; a label closer than this to a higher-priority one is hidden. */
export const MAP_LABEL_GAP = 4;

export const CAMERA_DURATION_MS = 650;
export const FILL_TRANSITION_MS = 380;

/** Side panel width limits in pixels; the maximum is further capped at half the viewport. */
export const PANEL_MIN_WIDTH = 340;
export const PANEL_MAX_WIDTH = 640;
export const PANEL_DEFAULT_WIDTH = 420;
export const PANEL_KEYBOARD_STEP = 24;

/** Camera of the 3D view: tilt towards the horizon and a slight turn so the coast faces the viewer. */
export const MAP_3D_PITCH = 52;
export const MAP_3D_BEARING = -14;
export const MAP_MAX_PITCH = 65;
/**
 * Extra zoom when framing the whole delta in 3D: fitting a tilted view leaves wide empty margins around the
 * ground footprint, so the delta would otherwise look small.
 */
export const MAP_3D_OVERVIEW_ZOOM_BOOST = 0.45;

/**
 * Block heights in metres for the 3D view, heavily exaggerated because the delta is about 250 km across and
 * nearly flat. Every unit stands on a plinth so the delta reads as one landmass; severity (drought or salinity
 * risk, 0 to 1) adds up to EXTRUSION_SEVERITY_HEIGHT on top.
 */
export const EXTRUSION_PLINTH_HEIGHT = 4000;
export const EXTRUSION_SEVERITY_HEIGHT = 45000;
export const EXTRUSION_SELECTED_LIFT = 6000;
export const EXTRUSION_HOVER_LIFT = 2500;
export const EXTRUSION_TRANSITION_MS = 600;

/**
 * Lead times that show a yes/no drought warning. At three months the class decision needs a large drought bias to
 * reach the pre-registered recall, which leaves almost no month classed as normal on the test split, so h3 shows
 * probabilities and the SPEI-3 value only.
 */
export const WARNING_HORIZONS: readonly number[] = [1, 2];
