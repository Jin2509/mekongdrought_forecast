# website_ui: giao diện MekoDrought

Giao diện công khai của dự án: bản đồ dự báo hạn, cảnh báo mặn, khuyến nghị canh tác và trang cộng đồng cho 13 tỉnh ĐBSCL.

Next.js 16 (App Router, xuất tĩnh), React 19, TypeScript, ECharts. Font Be Vietnam Pro. Bản đồ là SVG tự dựng, không phụ thuộc máy chủ bản đồ nền.

## Chạy

```bash
cd website_ui
npm ci
npm run dev          # http://localhost:5173
```

| Lệnh | Việc |
|---|---|
| `npm run build` | Xuất trang tĩnh ra `out/`, phục vụ được bằng nginx hoặc Caddy |
| `npm start` | Chạy thử `out/` trên máy |
| `npm run lint`, `npm run typecheck` | Kiểm tra mã |
| `npm run data` | Dựng lại `src/data/{history,stats,agri,meta}.json` từ `data/processed` và `data/external` |
| `npm run geo` | Tải nguồn ranh giới về `scripts/.cache/`, dựng lại `src/data/map/` |

Cần Node 20.9 trở lên. Lần build đầu cần mạng để `next/font` tải Be Vietnam Pro; sau đó font được phục vụ từ chính website.

Biến môi trường nằm trong `.env.example`. Chép thành `.env.local` để dùng.

## Cấu trúc

```
public/brand/            logo.svg, icon cài đặt
scripts/                 build-data.ts, build-geo.ts
src/
  app/                   CHỈ định tuyến và metadata, mỗi page.tsx vài dòng
    page.tsx             / (bản đồ, chiếm trọn màn hình)
    (content)/           nhóm trang có chân trang: khuyen-nghi, mo-hinh, cong-dong
  config/                site.ts, navigation.ts
  styles/                tokens.css (màu, cỡ), globals.css
  components/            dùng chung, không gắn với một trang nào
    brand/               Logo, Mascot
    layout/              SiteHeader, MainNav, MobileTabs, NavLinks, SiteFooter, PageContainer, PageHeader
    ui/                  Button, Card, Field, Icon, Segmented, Select, ShareButton, Skeleton, ErrorNote
    common/              IssuePicker, ScaleList (có hiểu biết về nghiệp vụ, dùng ở nhiều trang)
    charts/              Chart, EChart, theme.ts
  features/              mỗi trang một thư mục, chỉ xuất ra trang qua index.ts
    forecast/
      components/        ForecastPage, MapToolbar, PanelShell
        map/             DeltaMap, MapBaseLayers, ProvinceLayer, BoundaryLayer, MapLabels, MapLegend, MapTooltip, ZoomControls
        overview/        OverviewPanel, ProvinceRow
        detail/          DetailPanel, DetailHeader, StatTiles, DroughtCards, SalinityCards, SriMeter
      charts/            spei, probability, shap, flow, sriParts
      hooks/             useForecastParams, useForecastData, useUnitDetail, useMapZoom
      lib/               mapData, unitDisplay, regionSummary
      types.ts
    advice/              components/, hooks/ (useAdviceParams, useChat)
    model/               components/, charts/ (accuracy, confusion)
    community/           components/, hooks/, content.ts (toàn bộ chữ tĩnh)
  lib/
    api/                 types.ts (hợp đồng dữ liệu), index.ts (chọn mock hoặc API), http.ts
      mock/              index.ts (endpoint), dataset.ts, predictor.ts, rules.ts
    domain/              sri, stations, aggregate, calendar, scales
    hooks/               useAsync, usePopover, useCopyFeedback
    utils/               format, math
  data/                  JSON đã dựng sẵn, map/delta.json là hình học bản đồ
```

### Quy ước

- **Mỗi component một thư mục:** `TenComponent/TenComponent.tsx`, `TenComponent.module.css`, `index.ts`. Nhập bằng đường dẫn thư mục: `@/components/ui/Card`.
- **`app/` chỉ định tuyến.** Giao diện nằm trong `features/`, trang gọi đúng một component.
- **Dùng ở đâu đặt ở đó:** một trang dùng thì để trong `features/<trang>`; từ hai trang trở lên thì chuyển lên `components/`. Một feature không nhập từ feature khác.
- **Logic tách khỏi giao diện:** trạng thái và gọi dữ liệu vào `hooks/`, cấu hình đồ thị vào `charts/`, tính toán thuần vào `lib/`.
- Giữ component dưới khoảng 100 dòng; dài hơn thì tách tiếp.

## Quy tắc giao diện

- **Không dùng icon hệ thống.** Không emoji, không ký tự như mũi tên hay dấu nhân làm icon. Mọi icon nằm trong `components/ui/Icon/icons.ts`, vẽ tay trên lưới 24.
- **Không dùng control gốc của trình duyệt** có giao diện phụ thuộc hệ điều hành: thẻ select, ô chọn ngày, thanh trượt. Dùng `Select`, `Segmented`, `IssuePicker`.
- **Trạng thái xem nằm trong URL** (`?month=2016-01&h=2&mode=salinity&level=6&unit=BT`), để liên kết chia sẻ mở đúng màn hình đó.
- **Bản đồ chỉ vẽ vùng ĐBSCL.** Nếu sau này vẽ toàn lãnh thổ Việt Nam thì phải thể hiện quần đảo Hoàng Sa và Trường Sa.

## Dữ liệu

| Phần | Nguồn | Trạng thái |
|---|---|---|
| Lịch sử SPEI, mưa, ET0, ẩm đất, gió, triều | `data/processed/dataset_monthly_full.csv` | **thật** |
| Dị thường lưu lượng Tân Châu, Kratie, ONI, DMI | như trên | **thật** |
| Ngưỡng chịu mặn, lịch thời vụ, cây/con theo tỉnh | `data/external/agri_profile.yaml` | **thật** (giá trị tham khảo) |
| Ngưỡng SRI p60, p85 (mùa khô, train đến 2018-09) | tính theo công thức C3 | thật, SPEI-3 dùng giá trị quan trắc |
| Dự báo h1–h3, khoảng q0,1–q0,9, xác suất, SHAP | `src/lib/api/mock/predictor.ts` (mô hình tuyến tính giả lập) | **mẫu** |
| Ma trận nhầm lẫn, balanced accuracy | `src/lib/api/mock/index.ts` | **mẫu** (số mẫu theo lớp khớp A4) |
| Khuyến nghị (luật D5), chat RAG | `src/lib/api/mock/rules.ts`, `index.ts` | **mẫu**, chưa nối RAG |

### Bản đồ

`scripts/build-geo.ts` ghép các nguồn rồi chiếu sẵn thành đường SVG:

| Lớp | Nguồn | Giấy phép |
|---|---|---|
| Bờ biển, 6 tỉnh/thành 2025 | OCHA COD-AB VNM v02 (Tổng cục Thống kê, 25/09/2025) | CC BY-IGO |
| Ranh giới 13 tỉnh cũ (địa giới 2008) | geoBoundaries gbOpen VNM ADM1 | Public domain |
| Nền Campuchia | geoBoundaries gbOpen KHM ADM0 | ODbL |
| Nhánh sông chính | OpenStreetMap qua Overpass | ODbL |

Nguồn 13 tỉnh cũ thô hơn COD, nên mỗi tỉnh 2025 được chia lại cho các tỉnh cũ thuộc về nó: giao với ranh giới cũ, phần dư ven biển và đảo gán cho tỉnh cũ gần nhất. Kết quả khớp đúng bờ biển COD, không hở, không chồng lấn; riêng đoạn ranh giữa hai tỉnh cũ vẫn chỉ chính xác đến mức của nguồn geoBoundaries. Tây Ninh mới chỉ có phần Long An cũ, vì Tây Ninh cũ không có trạm.

## Chuyển sang API thật

```
NEXT_PUBLIC_API_URL=http://localhost:8000
```

`src/lib/api/index.ts` sẽ gọi các endpoint E2: `/forecast`, `/history`, `/salinity-risk`, `/explain`, `/metrics`, `/recommendations`, `POST /chat`. JSON trả về phải đúng các kiểu trong `src/lib/api/types.ts`, chính là dạng `src/lib/api/mock/` đang trả. Biến này được gắn vào lúc build, đổi giá trị thì phải build lại.

## Đối chiếu với tài liệu cũ

`docs/roadmap` và `docs/sprints` được viết khi giao diện còn dùng Vite. Khi làm theo các tài liệu đó, đổi như sau:

| Trong tài liệu | Hiện tại |
|---|---|
| `VITE_API_URL` | `NEXT_PUBLIC_API_URL` |
| `dist/`, `vite.config.js` | `out/`, `next.config.ts` |
| `src/api/mock.js` | `src/lib/api/mock/` (hàm `rules` ở `rules.ts`) |
| `src/api/index.js` | `src/lib/api/index.ts`, `http.ts` |
| `src/api/sri.js` | `src/lib/domain/sri.ts` |
| `src/lib/aggregate.js`, `stations.js` | `src/lib/domain/aggregate.ts`, `stations.ts` |
| `src/lib/format.js` | `src/lib/domain/scales.ts`, `src/lib/utils/format.ts`, `math.ts` |
| `MapView.jsx` (`unitStyle`) | `features/forecast/lib/unitDisplay.ts` (`unitFill`), `components/map/` |
| `DetailPanel.jsx` | `features/forecast/components/detail/` |
| `AdvicePage.jsx` | `features/advice/components/` |
| `ModelPage.jsx` | `features/model/components/` |
| `App.jsx` (`openAdvice`) | `adviceHref` trong `detail/DetailPanel` |
| `latestMonth`, `availableMonths`, `addMonths` từ mock | `src/lib/domain/calendar.ts` |

Đường dẫn `src/data/stats.json`, `history.json`, `agri.json` và cổng dev 5173 không đổi. Trang con được xuất thành thư mục riêng (`/khuyen-nghi/index.html`), nên nginx chỉ cần phục vụ tĩnh, không cần fallback SPA.

## Kiểm tra ba luồng

1. **Xem dự báo:** trang Bản đồ, lớp "Mức hạn", chọn tháng phát hành (ví dụ "Hạn mặn 2016"), chọn tháng dự báo, bấm một tỉnh. Kết quả: SPEI-3, xác suất ba lớp, SHAP.
2. **Xem nguy cơ mặn:** chuyển "Nguy cơ mặn", bấm tỉnh. Kết quả: chỉ số SRI, các thành phần, lưu lượng sông. Có thể chuyển sang "6 tỉnh 2025".
3. **Nhận khuyến nghị:** "Xem khuyến nghị canh tác" hoặc menu Khuyến nghị, lọc theo cây/con, hỏi trong khung chat.
