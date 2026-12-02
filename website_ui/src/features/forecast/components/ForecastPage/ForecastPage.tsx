"use client";

import dynamic from "next/dynamic";
import { Suspense, useMemo, type CSSProperties } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { unitsFor } from "@/lib/domain/stations";
import { useMediaQuery } from "@/lib/hooks/useMediaQuery";
import { useForecastData } from "../../hooks/useForecastData";
import { useForecastParams } from "../../hooks/useForecastParams";
import { usePanelLayout } from "../../hooks/usePanelLayout";
import { DetailPanel } from "../detail/DetailPanel";
import { MapControls } from "../MapControls";
import { OverviewPanel } from "../overview/OverviewPanel";
import { SidePanel } from "../SidePanel";
import styles from "./ForecastPage.module.css";

/** Height reserved for the floating timeline and legend along the bottom edge of the map on desktop. */
const BOTTOM_OVERLAY_HEIGHT = 96;

// MapLibre and the map geometry live in their own chunk so the first paint stays light on mobile networks.
const DeltaMap = dynamic(() => import("../map/DeltaMap").then((m) => m.DeltaMap), {
  ssr: false,
  loading: () => <Skeleton height="100%" />,
});

function ForecastView() {
  const { params, update } = useForecastParams();
  const { month, h, level, layer, unitId } = params;
  const units = useMemo(() => unitsFor(level), [level]);
  const { data, values, error } = useForecastData(month, units, h);
  const panel = usePanelLayout();
  const isDesktop = useMediaQuery("(min-width: 1024px)", true);
  const unit = unitId ? units.find((u) => u.id === unitId) : undefined;

  const panelInset = isDesktop && !panel.isCollapsed ? panel.width : 0;
  // While dragging, overlays follow the panel live but the map camera waits for the final width.
  const committedInset = panel.isResizing ? undefined : panelInset;
  const mapInset = useMemo(
    () => ({ right: committedInset ?? 0, bottom: isDesktop ? BOTTOM_OVERLAY_HEIGHT : 0 }),
    [committedInset, isDesktop],
  );
  const { expand } = panel;
  const handleSelect = (id: string) => {
    expand();
    update({ unitId: id });
  };

  return (
    <div className={styles.page} data-fullbleed data-resizing={panel.isResizing || undefined}
         style={{ "--inset-right": `${panelInset}px` } as CSSProperties}>
      <section className={styles.mapColumn} aria-label="Bản đồ dự báo">
        <div className={styles.map}>
          <DeltaMap level={level} layer={layer} values={values} selectedId={unitId} inset={mapInset} onSelect={handleSelect} />
        </div>
        <MapControls params={params} onUpdate={update}
                     errorMessage={error && `Không tải được dự báo: ${error.message}`} />
      </section>
      <SidePanel width={panel.width} isCollapsed={panel.isCollapsed} isResizing={panel.isResizing}
                 onWidthChange={panel.setWidth} onResizingChange={panel.setIsResizing} onToggle={panel.toggle}
                 onResetWidth={panel.resetWidth}>
        <div key={unit && data ? unit.id : "overview"} className={styles.enter}>
          {unit && data ? (
            <DetailPanel unit={unit} params={params} forecasts={data.forecasts} risk={data.risk}
                         onHorizonChange={(x) => update({ h: x })} onClose={() => update({ unitId: undefined })} />
          ) : (
            <OverviewPanel params={params} units={units} values={values} forecasts={data?.forecasts} thresholds={data?.risk.thresholds}
                           onSelect={handleSelect} />
          )}
        </div>
      </SidePanel>
    </div>
  );
}

/**
 * Map-first layout used by large forecast sites: the map fills the screen with floating controls, and a
 * collapsible, resizable side panel shows the region overview or the selected province.
 */
export function ForecastPage() {
  return (
    <Suspense>
      <ForecastView />
    </Suspense>
  );
}
