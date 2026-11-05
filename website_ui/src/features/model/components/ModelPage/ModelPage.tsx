"use client";

import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { Skeleton } from "@/components/ui/Skeleton";
import { api, USING_MOCK } from "@/lib/api";
import { useAsync } from "@/lib/hooks/useAsync";
import { AccuracyCard } from "../AccuracyCard";
import { ConfusionCard } from "../ConfusionCard";
import { MetricsTable } from "../MetricsTable";
import styles from "./ModelPage.module.css";

export function ModelPage() {
  const { data: metrics, error } = useAsync(() => api.getMetrics(), []);

  return (
    <PageContainer>
      <PageHeader title="Đánh giá mô hình">
        <p>
          Mô hình dự báo đúng đến đâu? Trang này công khai kết quả trên dữ liệu mô hình chưa từng thấy,
          so với hai cách đoán đơn giản: lấy trung bình nhiều năm (Climatology) và giữ nguyên tháng hiện tại (Persistence).
        </p>
        {USING_MOCK && <p className={styles.sample}>Các số dưới đây đang là số mẫu, sẽ thay bằng kết quả huấn luyện thật.</p>}
      </PageHeader>
      <div className={styles.stack}>
        {error && <ErrorNote message={`Không tải được chỉ số: ${error.message}`} />}
        {!metrics && !error && <Skeleton height={420} />}
        {metrics && (
          <>
            <AccuracyCard metrics={metrics} />
            <ConfusionCard metrics={metrics} />
            <MetricsTable metrics={metrics} />
          </>
        )}
      </div>
    </PageContainer>
  );
}
