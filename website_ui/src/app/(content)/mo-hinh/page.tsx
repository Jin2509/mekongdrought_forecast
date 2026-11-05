import type { Metadata } from "next";
import { ModelPage } from "@/features/model";

export const metadata: Metadata = {
  title: "Đánh giá mô hình",
  description: "Kết quả đánh giá công khai của mô hình dự báo hạn cho Đồng bằng sông Cửu Long.",
};

export default function Page() {
  return <ModelPage />;
}
