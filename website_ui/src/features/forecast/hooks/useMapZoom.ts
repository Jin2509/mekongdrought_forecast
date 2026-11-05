"use client";

import { select } from "d3-selection";
import { zoom, zoomIdentity, type D3ZoomEvent, type ZoomBehavior } from "d3-zoom";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Phóng to và kéo bản đồ SVG. Đặt biến CSS --u (số đơn vị SVG ứng với 1 px màn hình) trên khung bao
 * để nhãn giữ nguyên cỡ chữ ở mọi mức phóng và mọi kích thước khung.
 */
export function useMapZoom(width: number, height: number, onZoom?: () => void) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const worldRef = useRef<SVGGElement>(null);
  const behavior = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const fit = useRef(1);
  const k = useRef(1);
  const notify = useRef(onZoom);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    notify.current = onZoom;
  }, [onZoom]);

  useEffect(() => {
    const node = svgRef.current!;
    const syncUnit = () => canvasRef.current?.style.setProperty("--u", String(1 / (fit.current * k.current)));

    const ro = new ResizeObserver(([e]) => {
      fit.current = Math.min(e.contentRect.width / width, e.contentRect.height / height) || 1;
      syncUnit();
    });
    ro.observe(node);

    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 8])
      .translateExtent([[-width * 0.35, -height * 0.35], [width * 1.35, height * 1.35]])
      // Trên điện thoại một ngón vẫn cuộn trang; chỉ kéo bản đồ khi đã phóng to hoặc dùng hai ngón.
      .filter((e) => {
        if (e.type === "touchstart") return e.touches.length > 1 || k.current > 1;
        return !e.button;
      })
      .on("zoom", (e: D3ZoomEvent<SVGSVGElement, unknown>) => {
        k.current = e.transform.k;
        worldRef.current?.setAttribute("transform", e.transform.toString());
        syncUnit();
        setZoomed(e.transform.k > 1.001);
        node.style.touchAction = e.transform.k > 1 ? "none" : "pan-y";
        notify.current?.();
      });
    behavior.current = z;
    const sel = select(node);
    sel.call(z);
    node.style.touchAction = "pan-y";
    return () => {
      ro.disconnect();
      sel.on(".zoom", null);
    };
  }, [width, height]);

  const zoomBy = useCallback((f: number) => {
    if (svgRef.current && behavior.current) select(svgRef.current).call(behavior.current.scaleBy, f);
  }, []);
  const resetZoom = useCallback(() => {
    if (svgRef.current && behavior.current) select(svgRef.current).call(behavior.current.transform, zoomIdentity);
  }, []);

  return { canvasRef, svgRef, worldRef, zoomed, zoomBy, resetZoom };
}
