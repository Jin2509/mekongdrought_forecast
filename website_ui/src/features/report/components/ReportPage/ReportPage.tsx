"use client";

import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatNumber } from "@/lib/utils/format";
import { REPORT_PAGE_COPY, REPORT_SECTIONS } from "../../content";
import { useReport } from "../../hooks/useReport";
import type { Report } from "../../types";
import { AcceptanceCard } from "../acceptance/AcceptanceCard";
import { ForwardCard } from "../forward/ForwardCard";
import { ComparisonCard } from "../model/ComparisonCard";
import { ConfusionGrid } from "../model/ConfusionGrid";
import { LossCard } from "../model/LossCard";
import { RatesCard } from "../model/RatesCard";
import { RocCard } from "../model/RocCard";
import { SearchCard } from "../model/SearchCard";
import { StatTiles, type StatTile } from "../overview/StatTiles";
import { RagCard } from "../rag/RagCard";
import { ReportSection } from "../ReportSection";
import { SriCard } from "../salinity/SriCard";
import { SpeiStationCard } from "../spei/SpeiStationCard";
import { SpeiSummaryCard } from "../spei/SpeiSummaryCard";
import { SpeiTimelineCard } from "../spei/SpeiTimelineCard";
import styles from "./ReportPage.module.css";

function headlineTiles(report: Report): StatTile[] {
  const h1 = report.horizons.find((h) => h.h === 1);
  return [
    { value: `${report.stations} tỉnh`, label: "Phạm vi", detail: `${report.features} đặc trưng đầu vào` },
    ...report.horizons.map((h) => ({
      value: formatNumber(h.test.ba), label: `Balanced acc. h${h.h}`, detail: `mục tiêu ${formatNumber(report.target)}`,
    })),
    ...(h1 ? [{ value: formatNumber(h1.spei.r), label: "Tương quan SPEI-3 h1", detail: `RMSE ${formatNumber(h1.spei.rmse)}` }] : []),
  ];
}

/** Sections that only exist when their evaluation has been run; the others are always present. */
function hasSection(report: Report | undefined, id: string): boolean {
  if (id === REPORT_SECTIONS.forward.id) return Boolean(report?.forward);
  if (id === REPORT_SECTIONS.salinity.id) return Boolean(report?.salinity);
  if (id === REPORT_SECTIONS.rag.id) return Boolean(report?.rag);
  if (id === REPORT_SECTIONS.acceptance.id) return Boolean(report?.acceptance.length);
  return true;
}

/**
 * Metrics page loaded live from the API's `/report`: drought-model accuracy, loss, ratio metrics, SPEI-3 skill and
 * the forward check, then the salinity index check, the advice-chat retrieval scores and the acceptance gates.
 */
export function ReportPage() {
  const { report, error } = useReport();
  return (
    <PageContainer>
      <PageHeader title={REPORT_PAGE_COPY.title}>
        <p>{REPORT_PAGE_COPY.lead}</p>
        {report && <p className={styles.updated}>{REPORT_PAGE_COPY.updatedPrefix} {report.updated}</p>}
      </PageHeader>
      <nav className={styles.toc} aria-label={REPORT_PAGE_COPY.sectionNavLabel}>
        {Object.values(REPORT_SECTIONS).filter((s) => hasSection(report, s.id))
          .map((s) => <a key={s.id} href={`#${s.id}`}>{s.title}</a>)}
      </nav>
      {error && <div className={styles.tiles}><ErrorNote message={`Không tải được số liệu: ${error.message}`} /></div>}
      {!report && !error && <div className={styles.tiles}><Skeleton height={420} /></div>}
      {report && (
        <>
          <div className={styles.tiles}>
            <StatTiles tiles={headlineTiles(report)} label="Thông số chính của mô hình" />
          </div>
          <ReportSection copy={REPORT_SECTIONS.accuracy}>
            <ComparisonCard horizons={report.horizons} target={report.target} />
            <SearchCard search={report.search} maxGap={report.maxGap} />
          </ReportSection>
          <ReportSection copy={REPORT_SECTIONS.loss}>
            <LossCard horizons={report.horizons} />
          </ReportSection>
          <ReportSection copy={REPORT_SECTIONS.rates}>
            <RatesCard horizons={report.horizons} />
            <ConfusionGrid horizons={report.horizons} />
            <RocCard horizons={report.horizons} />
          </ReportSection>
          <ReportSection copy={REPORT_SECTIONS.spei}>
            <SpeiSummaryCard horizons={report.horizons} />
            <SpeiTimelineCard series={report.speiSeries} horizons={report.horizons} />
            <SpeiStationCard horizons={report.horizons} />
          </ReportSection>
          {report.forward && (
            <ReportSection copy={REPORT_SECTIONS.forward}>
              <ForwardCard forward={report.forward} horizons={report.horizons} />
            </ReportSection>
          )}
          {report.salinity && (
            <ReportSection copy={REPORT_SECTIONS.salinity}>
              <SriCard salinity={report.salinity} />
            </ReportSection>
          )}
          {report.rag && (
            <ReportSection copy={REPORT_SECTIONS.rag}>
              <RagCard rag={report.rag} />
            </ReportSection>
          )}
          {report.acceptance.length > 0 && (
            <ReportSection copy={REPORT_SECTIONS.acceptance}>
              {report.acceptance.map((w) => <AcceptanceCard key={w.week} week={w} />)}
            </ReportSection>
          )}
        </>
      )}
    </PageContainer>
  );
}
