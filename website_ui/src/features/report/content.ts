/** Vietnamese copy of the metrics page. Numbers are never written here; they come from the report data. */

export const REPORT_PAGE_COPY = {
  title: "Số liệu đồ án",
  lead: "Số liệu của toàn đồ án: mô hình dự báo hạn (độ chính xác, hàm mất mát, các độ đo tỉ lệ, SPEI-3 dự báo so với SPEI-3 thật), chỉ số rủi ro mặn, hỏi đáp dựa trên tài liệu và nghiệm thu tự động. API đọc trực tiếp reports/, nên chạy lại đánh giá là trang hiện số mới.",
  updatedPrefix: "Số liệu cập nhật lúc",
  sectionNavLabel: "Các phần của trang",
} as const;

export interface ReportSectionCopy {
  id: string;
  title: string;
  lead: string;
}

export const REPORT_SECTIONS = {
  accuracy: {
    id: "accuracy",
    title: "1. Độ chính xác",
    lead: "Độ đo chính là balanced accuracy (trung bình recall ba lớp), vì lớp Hạn hiếm. Chọn cấu hình bằng CV, chấm test đúng một lần.",
  },
  loss: {
    id: "ham-mat-mat",
    title: "2. Hàm mất mát",
    lead: "Mô hình tối thiểu hóa cross-entropy có L2. Loss khi học giảm đều và hội tụ; log-loss trên dữ liệu mới thấp hơn baseline.",
  },
  rates: {
    id: "do-do-ti-le",
    title: "3. Các độ đo tỉ lệ",
    lead: "Recall từng lớp, FAR, CSI, ma trận nhầm lẫn và đường ROC của lớp Hạn trên tập test.",
  },
  spei: {
    id: "spei",
    title: "4. SPEI-3 trên tập test",
    lead: "So giá trị SPEI-3 dự báo với SPEI-3 thật ở từng tháng và từng tỉnh, đối chiếu với Persistence (giữ nguyên SPEI-3 lúc phát hành).",
  },
  forward: {
    id: "sau-tap-test",
    title: "5. Sau tập test: kiểm chứng trên dữ liệu mới",
    lead: "Mô hình đóng băng dự báo các tháng phát hành sau 09/2025; SPEI-3 thật được tải mới sau khi mô hình và tập test đã khóa. Chỉ chấm sau khi cả bốn cổng kiểm tra đều đạt.",
  },
  salinity: {
    id: "chi-so-man",
    title: "6. Chỉ số rủi ro mặn SRI",
    lead: "SRI ghép dị thường lưu lượng Tân Châu, SPEI-3 dự báo, gió chướng và triều. Chưa có số đo độ mặn nên chỉ kiểm tra định tính: SRI phải báo mức Cao ở năm mặn lịch sử và ít báo Cao ở năm thường.",
  },
  rag: {
    id: "hoi-dap",
    title: "7. Hỏi đáp dựa trên tài liệu (RAG)",
    lead: "Câu trả lời chỉ ghép câu nguyên văn và fact đã duyệt từ kho tài liệu chính thống, kèm nguồn và số trang; không đủ căn cứ thì từ chối. Đo bằng bộ câu hỏi có đáp án.",
  },
  acceptance: {
    id: "nghiem-thu",
    title: "8. Nghiệm thu tự động",
    lead: "Các cổng kiểm tra chạy bằng python -m mekong.acceptance; mỗi cổng ghi số đo thật và đạt hoặc không đạt.",
  },
} as const satisfies Record<string, ReportSectionCopy>;
