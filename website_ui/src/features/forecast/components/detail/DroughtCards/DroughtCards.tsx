import { Chart } from "@/components/charts/Chart";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import type { Explanation } from "@/lib/api/types";
import { fmtMonth } from "@/lib/utils/format";
import { probabilityOption } from "../../../charts/probability";
import { shapOption } from "../../../charts/shap";
import { speiOption } from "../../../charts/spei";
import type { UnitForecast } from "../../../types";

export function DroughtCards({ fc, spei, shap, target }: {
  fc: UnitForecast;
  spei: { months: string[]; spei3: (number | null)[] } | null;
  shap: Pick<Explanation, "base" | "prediction" | "values"> | null;
  target: string;
}) {
  return (
    <>
      <Card title="SPEI-3: lịch sử và dự báo" sub="Đường nét đứt là trung vị dự báo, vùng cam là khoảng tin cậy 10–90%. Điểm hình thoi là giá trị đo thực nếu đã có.">
        {spei ? <Chart option={speiOption({ ...spei, fc })} height={280} label="Biểu đồ SPEI-3 lịch sử và dự báo" /> : <Skeleton height={280} />}
      </Card>
      <Card title="Xác suất ba lớp hạn" sub="Theo từng tháng dự báo.">
        <Chart option={probabilityOption(fc)} height={220} label="Xác suất hạn, bình thường, ẩm theo tháng dự báo" />
      </Card>
      <Card title={`Vì sao có dự báo tháng ${fmtMonth(target)}`} sub="Đóng góp của từng yếu tố (SHAP). Cam: kéo về phía hạn. Xanh: kéo về phía ẩm.">
        {shap ? <Chart option={shapOption(shap)} height={300} label="Đóng góp của các yếu tố vào dự báo" /> : <Skeleton height={300} />}
      </Card>
    </>
  );
}
