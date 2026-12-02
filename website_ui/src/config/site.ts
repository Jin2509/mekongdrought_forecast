/** Site identity and metadata. Colours are repeated here because metadata and the manifest cannot read CSS tokens. */
export const SITE = {
  name: "MekoDrought",
  tagline: "Dự báo hạn và mặn ĐBSCL",
  shortTagline: "Hạn & mặn ĐBSCL",
  description:
    "Bản đồ dự báo hạn, cảnh báo xâm nhập mặn và khuyến nghị canh tác cho 13 tỉnh Đồng bằng sông Cửu Long, xây dựng cùng cộng đồng.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:5173",
  themeColor: "#0b5d6b",
  backgroundColor: "#f4f6f8",
} as const;
