import type { IconName } from "@/components/ui/Icon";

/** Whether a data source on the site is real or still a placeholder sample. */
export enum DataState {
  Real = "real",
  Sample = "sample",
}

export interface WayToJoin {
  icon: IconName;
  title: string;
  text: string;
  href: string;
  cta: string;
}

export interface DataStatusItem {
  name: string;
  state: DataState;
  note: string;
}

export interface Credit {
  name: string;
  by: string;
}
