import type { Metadata } from "next";
import { AdvicePage } from "@/features/advice";

export const metadata: Metadata = {
  title: "Khuyến nghị canh tác",
  description: "Việc nên làm trong ba tháng tới theo tỉnh và cây trồng, vật nuôi ở Đồng bằng sông Cửu Long.",
};

export default function Page() {
  return <AdvicePage />;
}
