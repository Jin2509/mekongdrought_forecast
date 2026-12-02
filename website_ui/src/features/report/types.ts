import type {
  HorizonReport as HorizonReportDto, Report as ReportDto, SearchConfig as SearchConfigDto, SpeiPoint as SpeiPointDto,
} from "@/lib/api/types";

export type Horizon = 1 | 2 | 3;

/** API records with the lead time narrowed from `number` to `Horizon`, so it can index per-horizon tables. */
export type SearchConfig = Omit<SearchConfigDto, "h"> & { h: Horizon };
export type HorizonReport = Omit<HorizonReportDto, "h"> & { h: Horizon };
export type SpeiPoint = Omit<SpeiPointDto, "h"> & { h: Horizon };

export type Report = Omit<ReportDto, "search" | "horizons" | "speiSeries"> & {
  search: SearchConfig[];
  horizons: HorizonReport[];
  speiSeries: SpeiPoint[];
};
