"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { Map as MapLibreMap, Marker, setWorkerUrl, type GeoJSONSource, type MapLayerMouseEvent } from "maplibre-gl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BoundaryLevel } from "@/lib/domain/enums";
import {
  CAMERA_DURATION_MS, EXTRUSION_PLINTH_HEIGHT, MAP_3D_OVERVIEW_ZOOM_BOOST, EXTRUSION_SELECTED_LIFT, EXTRUSION_SEVERITY_HEIGHT, MAP_3D_BEARING,
  MAP_3D_PITCH, MAP_FOCUS_MAX_ZOOM, MAP_LABEL_GAP, MAP_MAX_PITCH, MAP_MAX_ZOOM, MAP_PAN_MARGIN_DEGREES, MAP_VALUE_LABEL_MIN_ZOOM,
  MAP_WORKER_URL, MAP_ZOOM_OUT_ALLOWANCE,
} from "../../../constants";
import { boundsOf, DELTA_BOUNDS, expandBounds, MAP_UNITS, PLACES, RELIEF_UNITS, type LngLatBounds } from "../../../lib/mapData";
import {
  boundaryPaint, buildMapStyle, extrusionHeightExpression, FLAT_LAYERS, fillColorExpression, LAYER, RELIEF_LAYERS,
  SOURCE, unitFilter,
} from "../../../lib/mapStyle";
import { describeUnit, unitFigure, unitFill, unitSeverity } from "../../../lib/unitDisplay";
import { MapToolbar } from "../MapToolbar";
import { MapTooltip } from "../MapTooltip";
import type { DeltaMapProps, MapInset } from "./DeltaMap.types";
import styles from "./DeltaMap.module.css";

setWorkerUrl(MAP_WORKER_URL);

/** Tooltips closer than this to the right edge of the visible map open to the left of the pointer. */
const TOOLTIP_FLIP_MARGIN = 260;
const VIEW_STORAGE_KEY = "mekodrought.mapView3d";
/** Web Mercator: metres per pixel at zoom 0 on the equator for 512 px tiles. */
const EQUATOR_METRES_PER_PIXEL = 40075016.686 / 512;

/** The new Tay Ninh has data only for its former Long An part. */
const LABEL_OVERRIDES: Readonly<Record<string, string>> = { "Tây Ninh": "Tây Ninh (phần Long An)" };

interface LabelMarker {
  id: string;
  lngLat: [number, number];
  host: HTMLElement;
  marker: Marker;
}

interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const overlaps = (a: Rect, b: Rect): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

interface HoverState {
  id: string;
  x: number;
  y: number;
  isFlipped: boolean;
}

function createMarkerHost(): HTMLDivElement {
  const host = document.createElement("div");
  host.className = styles.markerHost;
  return host;
}

const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const cameraDuration = (): number => (prefersReducedMotion() ? 0 : CAMERA_DURATION_MS);

/** Keeps the floating top bar, the bottom timeline and the side panel clear of the framed area. */
const framePaddingFor = (inset: MapInset) => ({ top: 72, bottom: inset.bottom + 24, left: 24, right: inset.right + 24 });

const cameraAngles = (is3d: boolean) => (is3d ? { pitch: MAP_3D_PITCH, bearing: MAP_3D_BEARING } : { pitch: 0, bearing: 0 });

function readStoredView(): boolean {
  try {
    return window.localStorage.getItem(VIEW_STORAGE_KEY) !== "2d";
  } catch {
    return true;
  }
}

/**
 * Screen offset, in pixels, that lifts a ground-anchored label onto the top of a block `height` metres tall.
 * A point at altitude h moves up the screen by about h × (pixels per metre) × sin(pitch).
 */
function liftOffset(map: MapLibreMap, height: number, latitude: number): number {
  const metresPerPixel = (EQUATOR_METRES_PER_PIXEL * Math.cos((latitude * Math.PI) / 180)) / 2 ** map.getZoom();
  return (height / metresPerPixel) * Math.sin((map.getPitch() * Math.PI) / 180);
}

/**
 * The delta alone, without any basemap, in a flat or a 3D view. In 3D every unit is a block whose height grows
 * with drought or salinity severity. Panning is limited to the delta, the camera can only rotate and tilt in
 * 3D, and touch devices need two fingers so the page still scrolls.
 */
export function DeltaMap({ level, layer, values, selectedId, inset, onSelect }: DeltaMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap>();
  const [is3d, setIs3d] = useState(true);
  const [hover, setHover] = useState<HoverState>();
  const [showValues, setShowValues] = useState(true);
  const hoveredId = useRef<string | undefined>(undefined);
  // Event handlers registered once on the map read the latest props through this ref.
  const latest = useRef({ level, inset, onSelect, is3d, selectedId });
  useEffect(() => {
    latest.current = { level, inset, onSelect, is3d, selectedId };
  }, [level, inset, onSelect, is3d, selectedId]);

  const units = MAP_UNITS[level];
  const featureById = useMemo(() => new Map(units.features.map((f) => [f.properties.id, f])), [units]);
  // Detached elements that MapLibre markers position; React renders the labels into them through portals.
  const labelHosts = useMemo(
    () => Object.fromEntries(units.features.map((f) => [f.properties.id, createMarkerHost()])),
    [units],
  );
  const placeHosts = useMemo(() => PLACES.map(() => createMarkerHost()), []);

  const heights = useMemo(() => Object.fromEntries(units.features.map((f) => {
    const id = f.properties.id;
    const lift = id === selectedId ? EXTRUSION_SELECTED_LIFT : 0;
    return [id, EXTRUSION_PLINTH_HEIGHT + unitSeverity(layer, values?.[id]) * EXTRUSION_SEVERITY_HEIGHT + lift];
  })), [units, layer, values, selectedId]);

  const frame = useCallback((target: LngLatBounds, maxZoom = MAP_FOCUS_MAX_ZOOM) => {
    if (!map) return;
    const angles = cameraAngles(is3d);
    const camera = map.cameraForBounds(target, { padding: framePaddingFor(inset), maxZoom, ...angles });
    if (!camera) return;
    const boost = is3d && target === DELTA_BOUNDS ? MAP_3D_OVERVIEW_ZOOM_BOOST : 0;
    map.easeTo({ ...camera, ...angles, zoom: Math.min(maxZoom, (camera.zoom ?? map.getZoom()) + boost), duration: cameraDuration() });
  }, [map, inset, is3d]);

  // Restore the viewer's 2D/3D choice after mount; the page is prerendered, so storage is not read during render.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore of a client-only preference
    setIs3d(readStoredView());
  }, []);

  // Create the map once. Everything it draws is bundled, so it never waits on a third-party tile server.
  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const startIn3d = readStoredView();
    const instance = new MapLibreMap({
      container: node,
      style: buildMapStyle(latest.current.level, startIn3d),
      bounds: DELTA_BOUNDS,
      fitBoundsOptions: { padding: framePaddingFor(latest.current.inset), ...cameraAngles(startIn3d) },
      maxBounds: expandBounds(DELTA_BOUNDS, MAP_PAN_MARGIN_DEGREES),
      maxZoom: MAP_MAX_ZOOM,
      maxPitch: MAP_MAX_PITCH,
      renderWorldCopies: false,
      attributionControl: false,
      cooperativeGestures: window.matchMedia("(pointer: coarse)").matches,
      reduceMotion: prefersReducedMotion() || undefined,
    });
    instance.getCanvas().setAttribute("aria-label", "Bản đồ Đồng bằng sông Cửu Long");
    instance.once("load", () => {
      instance.setMinZoom(instance.getZoom() - MAP_ZOOM_OUT_ALLOWANCE);
      setMap(instance);
    });
    return () => instance.remove();
  }, []);

  // Switch between the flat and the 3D view: swap layers, allow rotation only in 3D, and tilt the camera.
  useEffect(() => {
    if (!map) return;
    for (const id of FLAT_LAYERS) map.setLayoutProperty(id, "visibility", is3d ? "none" : "visible");
    for (const id of RELIEF_LAYERS) map.setLayoutProperty(id, "visibility", is3d ? "visible" : "none");
    if (is3d) {
      map.dragRotate.enable();
      map.touchZoomRotate.enableRotation();
      map.touchPitch.enable();
    } else {
      map.dragRotate.disable();
      map.touchZoomRotate.disableRotation();
      map.touchPitch.disable();
    }
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, is3d ? "3d" : "2d");
    } catch {
      // Storage is optional; the view still switches for this visit.
    }
  }, [map, is3d]);

  // Swap the unit geometry when the boundary set changes.
  useEffect(() => {
    if (!map) return;
    (map.getSource(SOURCE.units) as GeoJSONSource | undefined)?.setData(units);
    (map.getSource(SOURCE.relief) as GeoJSONSource | undefined)?.setData(RELIEF_UNITS[level]);
    const paint = boundaryPaint(level);
    map.setPaintProperty(LAYER.legacyLines, "line-color", paint.legacy);
    map.setPaintProperty(LAYER.mergedLines, "line-color", paint.merged);
    hoveredId.current = undefined;
  }, [map, units, level]);

  // Recolour and re-height units; both animate through their paint transitions.
  useEffect(() => {
    if (!map || !values) return;
    const colors = Object.fromEntries(units.features.map((f) => [f.properties.id, unitFill(layer, values[f.properties.id])]));
    const expression = fillColorExpression(colors);
    map.setPaintProperty(LAYER.fill, "fill-color", expression);
    map.setPaintProperty(LAYER.extrusion, "fill-extrusion-color", expression);
  }, [map, units, layer, values]);

  useEffect(() => {
    map?.setPaintProperty(LAYER.extrusion, "fill-extrusion-height", extrusionHeightExpression(heights));
  }, [map, heights]);

  // Highlight the selected unit and move the camera to it, or back to the whole delta. Also re-frames when the
  // view switches between 2D and 3D, so the tilt and the framing change in one movement.
  useEffect(() => {
    if (!map) return;
    map.setFilter(LAYER.selectedCasing, unitFilter(selectedId));
    map.setFilter(LAYER.selected, unitFilter(selectedId));
    const feature = selectedId ? featureById.get(selectedId) : undefined;
    frame(feature ? boundsOf(feature) : DELTA_BOUNDS, feature ? MAP_FOCUS_MAX_ZOOM : MAP_MAX_ZOOM);
    // Re-frame only when the selection or the reserved space changes, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, selectedId, featureById, inset.right, inset.bottom, is3d]);

  // One HTML marker per unit hosts a React-rendered, keyboard-reachable label.
  const labelMarkers = useRef<LabelMarker[]>([]);
  const heightsRef = useRef(heights);
  useEffect(() => {
    heightsRef.current = heights;
  }, [heights]);

  /**
   * Places every label for the current camera: in 3D it is lifted onto the top of its block, then labels are
   * laid out greedily by priority (selected, hovered, then most severe) and any label that would overlap one
   * already placed, or fall outside the map, is hidden. Hidden labels are inert so keyboard focus skips them;
   * the side panel lists every province.
   */
  const placeLabels = useCallback(() => {
    if (!map) return;
    const { is3d: isRelief, selectedId: selected } = latest.current;
    const container = map.getContainer();
    const bounds: Rect = { left: 0, top: 0, right: container.clientWidth, bottom: container.clientHeight };
    const priority = (id: string) =>
      (id === selected ? 2e9 : 0) + (id === hoveredId.current ? 1e9 : 0) + (heightsRef.current[id] ?? 0);
    const placed: Rect[] = [];
    for (const label of [...labelMarkers.current].sort((a, b) => priority(b.id) - priority(a.id))) {
      const lift = isRelief ? liftOffset(map, heightsRef.current[label.id] ?? 0, label.lngLat[1]) : 0;
      label.marker.setOffset([0, -lift]);
      const point = map.project(label.lngLat);
      const element = label.host.firstElementChild as HTMLElement | null;
      const halfWidth = (element?.offsetWidth ?? 0) / 2 + MAP_LABEL_GAP;
      const halfHeight = (element?.offsetHeight ?? 0) / 2 + MAP_LABEL_GAP;
      const rect: Rect = { left: point.x - halfWidth, right: point.x + halfWidth, top: point.y - lift - halfHeight, bottom: point.y - lift + halfHeight };
      const isInside = rect.left >= bounds.left && rect.right <= bounds.right && rect.top >= bounds.top && rect.bottom <= bounds.bottom;
      const isVisible = label.id === selected || (isInside && !placed.some((other) => overlaps(rect, other)));
      if (isVisible) placed.push(rect);
      label.host.toggleAttribute("data-hidden", !isVisible);
      label.host.toggleAttribute("inert", !isVisible);
    }
  }, [map]);

  useEffect(() => {
    if (!map) return;
    labelMarkers.current = units.features.map((feature) => ({
      id: feature.properties.id,
      lngLat: feature.properties.label,
      host: labelHosts[feature.properties.id],
      marker: new Marker({ element: labelHosts[feature.properties.id] }).setLngLat(feature.properties.label).addTo(map),
    }));
    map.on("move", placeLabels);
    return () => {
      map.off("move", placeLabels);
      labelMarkers.current.forEach(({ marker }) => marker.remove());
      labelMarkers.current = [];
    };
  }, [map, units, labelHosts, placeLabels]);

  // Re-layout after React has rendered label changes (values shown or hidden, a new selection, new heights).
  useEffect(() => {
    const frameId = requestAnimationFrame(placeLabels);
    return () => cancelAnimationFrame(frameId);
  }, [placeLabels, heights, is3d, selectedId, hover?.id, showValues, values, layer]);

  useEffect(() => {
    if (!map) return;
    const markers = PLACES.map((place, i) => new Marker({ element: placeHosts[i] }).setLngLat(place.at).addTo(map));
    return () => markers.forEach((marker) => marker.remove());
  }, [map, placeHosts]);

  // Hover state, tooltip and click selection on whichever unit layer is visible.
  useEffect(() => {
    if (!map) return;
    const setHoverState = (id: string | undefined) => {
      for (const source of [SOURCE.units, SOURCE.relief]) {
        if (hoveredId.current) map.setFeatureState({ source, id: hoveredId.current }, { hover: false });
        if (id) map.setFeatureState({ source, id }, { hover: true });
      }
      hoveredId.current = id;
    };
    const handleMove = (event: MapLayerMouseEvent) => {
      const id = event.features?.[0]?.properties?.id;
      if (typeof id !== "string") return;
      if (id !== hoveredId.current) setHoverState(id);
      map.getCanvas().style.cursor = "pointer";
      const visibleWidth = map.getContainer().clientWidth - latest.current.inset.right;
      setHover({ id, x: event.point.x, y: event.point.y, isFlipped: event.point.x > visibleWidth - TOOLTIP_FLIP_MARGIN });
    };
    const handleLeave = () => {
      setHoverState(undefined);
      map.getCanvas().style.cursor = "";
      setHover(undefined);
    };
    const handleClick = (event: MapLayerMouseEvent) => {
      const id = event.features?.[0]?.properties?.id;
      if (typeof id === "string") latest.current.onSelect(id);
    };
    const handleZoom = () => setShowValues(map.getZoom() >= MAP_VALUE_LABEL_MIN_ZOOM);
    const handleMoveStart = () => setHover(undefined);
    handleZoom();
    for (const layerId of [LAYER.fill, LAYER.extrusion]) {
      map.on("mousemove", layerId, handleMove);
      map.on("mouseleave", layerId, handleLeave);
      map.on("click", layerId, handleClick);
    }
    map.on("zoom", handleZoom);
    map.on("movestart", handleMoveStart);
    return () => {
      for (const layerId of [LAYER.fill, LAYER.extrusion]) {
        map.off("mousemove", layerId, handleMove);
        map.off("mouseleave", layerId, handleLeave);
        map.off("click", layerId, handleClick);
      }
      map.off("zoom", handleZoom);
      map.off("movestart", handleMoveStart);
    };
  }, [map]);

  // The map lives in a flexible container; keep the canvas in sync with its size.
  useEffect(() => {
    const node = container.current;
    if (!map || !node) return;
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(node);
    return () => observer.disconnect();
  }, [map]);

  const hovered = hover ? featureById.get(hover.id) : undefined;

  return (
    <div className={styles.frame} data-view={is3d ? "3d" : "2d"}>
      <div ref={container} className={styles.canvas} />
      {!map && <div className={styles.loading} aria-hidden />}

      {units.features.map((feature) => {
        const { id, name } = feature.properties;
        const value = values?.[id];
        const figure = unitFigure(layer, value);
        return createPortal(
          <button type="button" className={styles.label} data-selected={id === selectedId || undefined}
                  aria-pressed={id === selectedId} aria-label={describeUnit(name, layer, value)} onClick={() => onSelect(id)}>
            <span>{LABEL_OVERRIDES[id] ?? name}</span>
            {figure && (showValues || id === selectedId || id === hover?.id) && <small>{figure}</small>}
          </button>,
          labelHosts[id],
          id,
        );
      })}
      {PLACES.map((place, i) => createPortal(
        <span className={styles.place} aria-hidden>{place.name}</span>,
        placeHosts[i],
        place.name,
      ))}

      <MapToolbar
        isDisabled={!map}
        is3d={is3d}
        onZoomIn={() => map?.zoomIn({ duration: cameraDuration() })}
        onZoomOut={() => map?.zoomOut({ duration: cameraDuration() })}
        onReset={() => frame(DELTA_BOUNDS, MAP_MAX_ZOOM)}
        onToggle3d={() => setIs3d((current) => !current)}
      />
      {hover && hovered && (
        <MapTooltip name={hovered.properties.name} layer={layer} value={values?.[hover.id]}
                    x={hover.x} y={hover.y} isFlipped={hover.isFlipped} />
      )}
      <p className={styles.credit}>
        {is3d && <span className={styles.reliefNote}>Độ cao khối thể hiện mức nghiêm trọng · </span>}
        Ranh giới: OCHA/GSO 2025, geoBoundaries · Sông: © OpenStreetMap
        {level === BoundaryLevel.Merged && " · 6 tỉnh/thành là trung bình các trạm thành viên"}
      </p>
    </div>
  );
}
