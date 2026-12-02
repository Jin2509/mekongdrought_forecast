/** Short labels reused by shared components across features. */
export const COMMON_LABELS = {
  share: "Chia sẻ",
  linkCopied: "Đã chép liên kết",
  issueMonth: "Tháng phát hành",
  previousIssueMonth: "Tháng phát hành trước",
  nextIssueMonth: "Tháng phát hành sau",
  openIssueCalendar: "mở lịch",
  pickIssueMonth: "Chọn tháng phát hành",
  latest: "Mới nhất",
  year: "Năm",
  monthsOfYear: "Các tháng năm",
  monthShort: "Th",
  mainMenu: "Menu chính",
  mobileMenu: "Menu chính trên điện thoại",
  footerLinks: "Liên kết cuối trang",
  homeLink: "về trang chủ",
} as const;

/** Shortcut label for a past drought and salinity event, e.g. "Hạn mặn 2016". */
export const droughtEventLabel = (year: string): string => `Hạn mặn ${year}`;

export const NOT_FOUND_COPY = {
  title: "Không tìm thấy trang này",
  body: "Liên kết có thể đã đổi. Bạn có thể quay lại bản đồ dự báo.",
  action: "Về bản đồ",
} as const;
