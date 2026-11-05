import type { Metadata } from "next";
import { CommunityPage } from "@/features/community";

export const metadata: Metadata = {
  title: "Cộng đồng",
  description: "Cùng kiểm chứng và cải thiện dự báo hạn mặn: báo quan sát thực địa, góp ý khuyến nghị, chia sẻ bản tin.",
};

export default function Page() {
  return <CommunityPage />;
}
