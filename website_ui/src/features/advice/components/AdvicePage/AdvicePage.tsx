"use client";

import { Suspense } from "react";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { Skeleton } from "@/components/ui/Skeleton";
import { api } from "@/lib/api";
import { addMonths } from "@/lib/domain/calendar";
import { STATION_BY_ID } from "@/lib/domain/stations";
import { useAsync } from "@/lib/hooks/useAsync";
import { formatMonth } from "@/lib/utils/format";
import { ALL_CROPS } from "../../constants";
import { useAdviceParams } from "../../hooks/useAdviceParams";
import { ActionCard } from "../ActionCard";
import { AdviceFilters } from "../AdviceFilters";
import { ChatBox } from "../ChatBox";
import styles from "./AdvicePage.module.css";

function AdviceView() {
  const { station, month, crop, update, setCrop } = useAdviceParams();
  const { data, isLoading, error } = useAsync(
    () => api.getRecommendations({ station, month, crop: crop === ALL_CROPS ? null : crop }),
    [station, month, crop],
  );
  const stationName = STATION_BY_ID[station]?.name ?? station;

  return (
    <PageContainer>
      <PageHeader title="Khuyến nghị canh tác">
        <p>
          Việc nên làm tại <b>{stationName}</b> trong ba tháng sau {formatMonth(month)} (đến {formatMonth(addMonths(month, 3))}),
          sắp theo mức ưu tiên, dựa trên dự báo hạn, nguy cơ mặn và cây trồng, vật nuôi của tỉnh.
        </p>
      </PageHeader>
      <AdviceFilters station={station} month={month} crop={crop} onUpdate={update} onCropChange={setCrop} />
      <div className={styles.layout}>
        <section className={styles.actions} aria-label="Danh sách khuyến nghị" aria-busy={isLoading}>
          {error && <ErrorNote message={`Không tải được khuyến nghị: ${error.message}`} />}
          {!data && !error && <Skeleton height={260} />}
          {data?.actions.map((action) => <ActionCard key={`${action.id}-${action.title}`} action={action} />)}
        </section>
        <ChatBox key={`${station}-${month}`} station={station} month={month} />
      </div>
    </PageContainer>
  );
}

/** Farming advice for one province: ranked actions from the rule engine next to the question-answer box. */
export function AdvicePage() {
  return (
    <Suspense>
      <AdviceView />
    </Suspense>
  );
}
