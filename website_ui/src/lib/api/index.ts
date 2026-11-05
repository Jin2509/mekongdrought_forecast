// Lớp truy cập dữ liệu của giao diện.
// Không đặt NEXT_PUBLIC_API_URL: dùng mock/, tải lười để trang đầu không phải kéo 400 KB dữ liệu lịch sử.
// Đặt NEXT_PUBLIC_API_URL: gọi FastAPI. Biến này gắn vào lúc build.
import { httpApi } from "./http";
import type { Api } from "./types";

export const USING_MOCK = !process.env.NEXT_PUBLIC_API_URL;

// Điều kiện đọc trực tiếp biến môi trường và import nằm ngay trong nhánh, để trình đóng gói loại hẳn mock khỏi bản build có API.
export const api: Api = process.env.NEXT_PUBLIC_API_URL
  ? httpApi
  : {
      getForecast: async (p) => (await import("./mock")).getForecast(p),
      getHistory: async (p) => (await import("./mock")).getHistory(p),
      getSalinityRisk: async (p) => (await import("./mock")).getSalinityRisk(p),
      getExplain: async (p) => (await import("./mock")).getExplain(p),
      getMetrics: async () => (await import("./mock")).getMetrics(),
      getRecommendations: async (p) => (await import("./mock")).getRecommendations(p),
      chat: async (p) => (await import("./mock")).chat(p),
    };
