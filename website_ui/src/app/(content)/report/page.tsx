import type { Metadata } from "next";
import { ReportPage } from "@/features/report";

export const metadata: Metadata = {
  title: "Số liệu đồ án",
  description: "Số liệu chính của mô hình dự báo hạn MekoDrought: độ chính xác, hàm mất mát và các độ đo tỉ lệ.",
};

export default function Page() {
  return <ReportPage />;
}
