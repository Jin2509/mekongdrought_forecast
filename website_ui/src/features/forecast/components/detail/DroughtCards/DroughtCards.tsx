import { Chart } from "@/components/charts/Chart";
import { ChartKey } from "../ChartKey";
import { BRAND, INK2 } from "@/components/charts/theme";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { ForecastClass } from "@/lib/domain/enums";
import { FORECAST_CLASS_COLORS, FORECAST_CLASSES } from "@/lib/domain/scales";
import { formatMonth } from "@/lib/utils/format";
import { FORECAST_CLASS_LABELS } from "@/locales/vi";
import { probabilityOption } from "../../../charts/probability";
import { shapOption } from "../../../charts/shap";
import { speiOption } from "../../../charts/spei";
import type { SpeiHistory, UnitExplanation } from "../../../hooks/useUnitDetail";
import type { UnitForecast } from "../../../types";

const DROUGHT_COLOR = FORECAST_CLASS_COLORS[ForecastClass.Drought];

export interface DroughtCardsProps {
  forecast: UnitForecast;
  spei?: SpeiHistory;
  shap?: UnitExplanation;
  target: string;
  month: string;
}

export function DroughtCards({ forecast, spei, shap, target, month }: DroughtCardsProps) {
  const hasObserved = forecast.horizons.some((h) => h.observed !== null);
  return (
    <>
      <Card title="SPEI-3: hai năm qua và ba tháng tới"
            sub={`Giá trị dưới −1 là hạn. Kéo hoặc cuộn trên biểu đồ để xem xa hơn; phát hành ${formatMonth(month)}.`}
            source="Nguồn: ERA5 (Open-Meteo), mô hình MekoDrought">
        <ChartKey items={[
          { label: "Lịch sử", color: INK2, shape: "line" },
          { label: "Dự báo trung vị", color: DROUGHT_COLOR, shape: "dashed" },
          { label: "Khoảng 10–90%", color: DROUGHT_COLOR, shape: "band" },
          ...(hasObserved ? [{ label: "SPEI-3 thật", color: BRAND, shape: "diamond" as const }] : []),
        ]} />
        {spei
          ? <Chart option={speiOption({ ...spei, forecast })} height={260} label="Biểu đồ SPEI-3 lịch sử và dự báo" />
          : <Skeleton height={260} />}
      </Card>
      <Card title="Xác suất ba lớp theo tháng" sub="Tổng mỗi hàng là 100%.">
        <ChartKey items={FORECAST_CLASSES.map((forecastClass) => ({ label: FORECAST_CLASS_LABELS[forecastClass], color: FORECAST_CLASS_COLORS[forecastClass], shape: "box" as const }))} />
        <Chart option={probabilityOption(forecast)} height={118} label="Xác suất hạn, bình thường, ẩm theo tháng dự báo" />
      </Card>
      <Card title={`Vì sao mô hình dự báo như vậy cho ${formatMonth(target)}`}
            sub="Mười yếu tố đóng góp nhiều nhất (SHAP). Thanh cam kéo dự báo về phía hạn, thanh xanh kéo về phía ẩm.">
        {shap ? <Chart option={shapOption(shap)} height={268} label="Đóng góp của các yếu tố vào dự báo" /> : <Skeleton height={268} />}
      </Card>
    </>
  );
}
