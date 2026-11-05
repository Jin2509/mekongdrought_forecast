"use client";

import { useCallback, useState } from "react";
import type { Level } from "@/lib/domain/stations";
import { useMapZoom } from "../../../hooks/useMapZoom";
import { MAP, MAP_LAYERS } from "../../../lib/mapData";
import type { Mode, UnitValues } from "../../../types";
import { BoundaryLayer } from "../BoundaryLayer";
import { MapBaseLayers } from "../MapBaseLayers";
import { MapLabels } from "../MapLabels";
import { MapLegend } from "../MapLegend";
import { MapTooltip } from "../MapTooltip";
import { ProvinceLayer, type HoverEvent } from "../ProvinceLayer";
import { ZoomControls } from "../ZoomControls";
import styles from "./DeltaMap.module.css";

interface Hover { id: string; x: number; y: number; flip: boolean }

export function DeltaMap({ level, mode, values, selected, onSelect }: {
  level: Level;
  mode: Mode;
  values: UnitValues | null;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const [hover, setHover] = useState<Hover | null>(null);
  const clearHover = useCallback(() => setHover(null), []);
  const { canvasRef, svgRef, worldRef, zoomed, zoomBy, resetZoom } = useMapZoom(MAP.width, MAP.height, clearHover);
  const units = MAP_LAYERS[level];
  const hovered = hover ? units.find((u) => u.id === hover.id) : undefined;
  const selectedUnit = selected ? units.find((u) => u.id === selected) : undefined;

  const trackHover = ({ id, clientX, clientY }: HoverEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    const x = clientX - r.left;
    setHover({ id, x, y: clientY - r.top, flip: x > r.width - 240 });
  };

  return (
    <div className={styles.frame}>
      <div className={styles.canvas} ref={canvasRef}>
        <svg ref={svgRef} viewBox={`0 0 ${MAP.width} ${MAP.height}`} preserveAspectRatio="xMidYMid meet" className={styles.svg}
             role="group" aria-label="Bản đồ Đồng bằng sông Cửu Long, chọn một tỉnh để xem chi tiết">
          <g ref={worldRef}>
            <MapBaseLayers />
            <ProvinceLayer units={units} mode={mode} values={values} selected={selected}
                           onSelect={onSelect} onHover={trackHover} onLeave={clearHover} />
            <BoundaryLayer level={level} hovered={hovered?.id === selected ? undefined : hovered} selected={selectedUnit} />
            <MapLabels units={units} selected={selected} />
          </g>
        </svg>
        <ZoomControls zoomed={zoomed} onZoom={zoomBy} onReset={resetZoom} />
        {hover && hovered && (
          <MapTooltip name={hovered.name} mode={mode} value={values?.[hover.id]} x={hover.x} y={hover.y} flip={hover.flip} />
        )}
      </div>
      <MapLegend mode={mode} />
      <p className={styles.credit}>
        Ranh giới: OCHA/GSO 2025, geoBoundaries. Sông: © OpenStreetMap.
        {level === "6" && " Giá trị 6 tỉnh/thành là trung bình các trạm thành viên; Tây Ninh mới chỉ có phần Long An cũ."}
      </p>
    </div>
  );
}
