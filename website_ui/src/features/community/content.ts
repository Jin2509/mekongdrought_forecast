// Nội dung tĩnh của trang Cộng đồng. Sửa chữ ở đây, không cần đụng tới component.
import type { IconName } from "@/components/ui/Icon";

export const WAYS: { icon: IconName; title: string; text: string; href: string; cta: string }[] = [
  { icon: "eye", title: "Báo điều bạn thấy ngoài đồng", text: "Độ mặn đo được, kênh cạn, cây bị cháy lá. Quan sát thực địa giúp kiểm chứng dự báo ở những nơi không có trạm đo.", href: "#bao-quan-sat", cta: "Mở biểu mẫu" },
  { icon: "message", title: "Góp ý về khuyến nghị", text: "Khuyến nghị nào không sát thực tế địa phương? Cán bộ khuyến nông và bà con hiểu rõ nhất điều này.", href: "#bao-quan-sat", cta: "Gửi góp ý" },
  { icon: "share", title: "Chia sẻ bản tin", text: "Gửi bản đồ đúng tháng, đúng tỉnh cho bà con và nhóm của bạn chỉ bằng một liên kết.", href: "/", cta: "Mở bản đồ" },
];

export const OBSERVATION_KINDS = [
  "Độ mặn trên sông, kênh", "Hạn, thiếu nước", "Thiệt hại cây trồng", "Thiệt hại vật nuôi", "Góp ý về khuyến nghị", "Khác",
];

export const DATA_STATUS: { name: string; state: "real" | "sample"; note: string }[] = [
  { name: "SPEI, mưa, bốc thoát hơi, ẩm đất, gió", state: "real", note: "ERA5 qua Open-Meteo" },
  { name: "Lưu lượng Tân Châu, Kratie", state: "real", note: "GloFAS qua Open-Meteo Flood" },
  { name: "ONI, DMI", state: "real", note: "NOAA" },
  { name: "Ngưỡng chịu mặn, lịch thời vụ", state: "real", note: "Hồ sơ nông nghiệp của dự án, giá trị tham khảo" },
  { name: "Dự báo 1–3 tháng, xác suất, SHAP", state: "sample", note: "Mô hình giả lập, chờ kết quả huấn luyện" },
  { name: "Nguy cơ mặn", state: "sample", note: "Công thức thật, nhưng đầu vào dự báo còn là mẫu" },
  { name: "Chỉ số đánh giá mô hình", state: "sample", note: "Số minh hoạ" },
  { name: "Khuyến nghị và hỏi đáp", state: "sample", note: "Luật mẫu, chưa nối kho tài liệu" },
];

export const CREDITS = [
  { name: "Ranh giới hành chính và bờ biển", by: "OCHA COD-AB, Tổng cục Thống kê, 2025 (CC BY-IGO)" },
  { name: "Ranh giới 13 tỉnh trước sáp nhập", by: "geoBoundaries gbOpen (public domain), cắt theo bờ biển COD" },
  { name: "Nền Campuchia", by: "geoBoundaries gbOpen (ODbL)" },
  { name: "Nhánh sông", by: "© OpenStreetMap contributors (ODbL)" },
  { name: "Khí tượng, thuỷ văn", by: "ERA5 và GloFAS qua Open-Meteo (CC BY 4.0)" },
  { name: "Chỉ số khí hậu", by: "NOAA CPC, NOAA PSL" },
];
