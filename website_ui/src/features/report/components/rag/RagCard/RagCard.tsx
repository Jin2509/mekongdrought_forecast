import { Card } from "@/components/ui/Card";
import type { RagReport } from "@/lib/api/types";
import { formatNumber, formatPercent } from "@/lib/utils/format";
import { StatTiles, type StatTile } from "../../overview/StatTiles";

export interface RagCardProps {
  rag: RagReport;
}

function ragTiles(rag: RagReport): StatTile[] {
  return [
    { value: String(rag.documents), label: "Tài liệu trong kho", detail: `${rag.chunks} đoạn đã lập chỉ mục` },
    { value: String(rag.facts), label: "Fact đã duyệt", detail: "câu trích có trong trang nguồn" },
    { value: formatNumber(rag.hit5), label: `Hit@${rag.topK}`, detail: `${rag.questionsIn} câu có trong kho` },
    { value: formatNumber(rag.mrr), label: "MRR", detail: "thứ hạng tài liệu đúng" },
    { value: `${rag.refusedOut}/${rag.questionsOut}`, label: "Từ chối đúng", detail: "câu ngoài kho" },
    {
      value: rag.falseRefusalIn === null ? "—" : formatPercent(rag.falseRefusalIn),
      label: "Từ chối nhầm", detail: `câu trong kho, ngưỡng ${formatNumber(rag.minScore)}`,
    },
  ];
}

/** Knowledge-base size and retrieval scores of the advice chat. */
export function RagCard({ rag }: RagCardProps) {
  return (
    <Card
      title="Kho tri thức và độ đo truy hồi"
      sub={`Chế độ ${rag.mode === "llm" ? "sinh câu trả lời bằng LLM" : "trích nguyên văn, không cần LLM"}. Số đo trên tập test của bộ câu hỏi có đáp án.`}
      source="Nguồn: reports/rag_eval.json (python -m mekong.rag.evaluate --no-llm), data/knowledge/manifest.csv, facts.csv"
    >
      <StatTiles tiles={ragTiles(rag)} label="Độ đo hỏi đáp dựa trên tài liệu" />
    </Card>
  );
}
