"use client";

import dynamic from "next/dynamic";
import { Suspense, useMemo } from "react";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { Skeleton } from "@/components/ui/Skeleton";
import { unitsFor } from "@/lib/domain/stations";
import { useForecastData } from "../../hooks/useForecastData";
import { useForecastParams } from "../../hooks/useForecastParams";
import { DetailPanel } from "../detail/DetailPanel";
import { MapToolbar } from "../MapToolbar";
import { OverviewPanel } from "../overview/OverviewPanel";
import styles from "./ForecastPage.module.css";

// Hình học bản đồ nằm ở chunk riêng để trang đầu nhẹ trên mạng di động.
const DeltaMap = dynamic(() => import("../map/DeltaMap").then((m) => m.DeltaMap), {
  ssr: false,
  loading: () => <Skeleton height="100%" />,
});

function ForecastView() {
  const { params, update } = useForecastParams();
  const { month, h, level, mode, unit: selected } = params;
  const units = useMemo(() => unitsFor(level), [level]);
  const { data, values, error } = useForecastData(month, units, h);
  const unit = selected ? units.find((u) => u.id === selected) : null;
  const select = (id: string) => update({ unit: id });

  return (
    <div className={styles.page} data-fullbleed data-has-detail={unit ? "" : undefined}>
      <section className={styles.mapColumn} aria-label="Bản đồ dự báo">
        <MapToolbar params={params} update={update} />
        {error && <ErrorNote message={`Không tải được dự báo: ${error.message}`} />}
        <DeltaMap level={level} mode={mode} values={values} selected={selected} onSelect={select} />
      </section>
      {unit && data ? (
        <DetailPanel key={unit.id} unit={unit} params={params} forecasts={data.forecasts} risk={data.risk}
                     onClose={() => update({ unit: null })} />
      ) : (
        <OverviewPanel params={params} units={units} values={values} onSelect={select} />
      )}
    </div>
  );
}

export function ForecastPage() {
  return (
    <Suspense>
      <ForecastView />
    </Suspense>
  );
}
