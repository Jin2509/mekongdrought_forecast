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
import { fmtMonth } from "@/lib/utils/format";
import { useAdviceParams } from "../../hooks/useAdviceParams";
import { ActionCard } from "../ActionCard";
import { AdviceFilters } from "../AdviceFilters";
import { ChatBox } from "../ChatBox";
import styles from "./AdvicePage.module.css";

function AdviceView() {
  const { station, month, crop, update, setCrop } = useAdviceParams();
  const { data, loading, error } = useAsync(
    () => api.getRecommendations({ station, month, crop: crop === "all" ? null : crop }),
    [station, month, crop],
  );

  return (
    <PageContainer>
      <PageHeader title="Khuyến nghị canh tác">
        <p>
          Việc nên làm tại <b>{STATION_BY_ID[station].name}</b> trong ba tháng sau {fmtMonth(month)} (đến {fmtMonth(addMonths(month, 3))}),
          sắp theo mức ưu tiên, dựa trên dự báo hạn, nguy cơ mặn và cây trồng, vật nuôi của tỉnh.
        </p>
      </PageHeader>
      <AdviceFilters station={station} month={month} crop={crop} onUpdate={update} onCrop={setCrop} />
      <div className={styles.layout}>
        <section className={styles.actions} aria-label="Danh sách khuyến nghị" aria-busy={loading}>
          {error && <ErrorNote message={`Không tải được khuyến nghị: ${error.message}`} />}
          {!data && !error && <Skeleton height={260} />}
          {data?.actions.map((a) => <ActionCard key={`${a.id}-${a.title}`} action={a} />)}
        </section>
        <ChatBox key={`${station}-${month}`} station={station} month={month} />
      </div>
    </PageContainer>
  );
}

export function AdvicePage() {
  return (
    <Suspense>
      <AdviceView />
    </Suspense>
  );
}
