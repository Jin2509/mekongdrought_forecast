import { ErrorNote } from "@/components/ui/ErrorNote";
import type { ForecastParams, UpdateParams } from "../../types";
import { MapLegend } from "../map/MapLegend";
import { LayerSwitch } from "./LayerSwitch";
import { Timeline } from "./Timeline";
import styles from "./MapControls.module.css";

export interface MapControlsProps {
  params: ForecastParams;
  onUpdate: UpdateParams;
  errorMessage?: string;
}

/**
 * Overlays floating on the map, in the Windy/Ventusky layout: the layer switch at the top, the timeline
 * and legend along the bottom edge. Only the panels take pointer events, so the map stays draggable.
 */
export function MapControls({ params, onUpdate, errorMessage }: MapControlsProps) {
  return (
    <>
      <div className={styles.top}>
        <LayerSwitch params={params} onUpdate={onUpdate} />
        {errorMessage && <ErrorNote message={errorMessage} />}
      </div>
      <div className={styles.bottom}>
        <Timeline params={params} onUpdate={onUpdate} />
        <MapLegend layer={params.layer} />
      </div>
    </>
  );
}
