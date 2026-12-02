import type { Station } from "@/lib/api/types";
import { BoundaryLevel } from "./enums";

/** The 13 stations, one per pre-2025 province; must match `config.yaml` and the `province_2025` dataset column. */
export const STATIONS: readonly Station[] = [
  { id: "AG", name: "An Giang", province2025: "An Giang", lat: 10.37, lon: 105.43, coastal: 0 },
  { id: "BL", name: "Bạc Liêu", province2025: "Cà Mau", lat: 9.294, lon: 105.727, coastal: 1 },
  { id: "BT", name: "Bến Tre", province2025: "Vĩnh Long", lat: 10.24, lon: 106.38, coastal: 1 },
  { id: "CM", name: "Cà Mau", province2025: "Cà Mau", lat: 9.18, lon: 105.15, coastal: 1 },
  { id: "CT", name: "Cần Thơ", province2025: "Cần Thơ", lat: 10.033, lon: 105.783, coastal: 0 },
  { id: "DT", name: "Đồng Tháp", province2025: "Đồng Tháp", lat: 10.46, lon: 105.63, coastal: 0 },
  { id: "HG", name: "Hậu Giang", province2025: "Cần Thơ", lat: 9.784, lon: 105.47, coastal: 0 },
  { id: "KG", name: "Kiên Giang", province2025: "An Giang", lat: 10.01, lon: 105.08, coastal: 1 },
  { id: "LA", name: "Long An", province2025: "Tây Ninh", lat: 10.535, lon: 106.413, coastal: 1 },
  { id: "ST", name: "Sóc Trăng", province2025: "Cần Thơ", lat: 9.603, lon: 105.973, coastal: 1 },
  { id: "TG", name: "Tiền Giang", province2025: "Đồng Tháp", lat: 10.36, lon: 106.36, coastal: 1 },
  { id: "TV", name: "Trà Vinh", province2025: "Vĩnh Long", lat: 9.935, lon: 106.345, coastal: 1 },
  { id: "VL", name: "Vĩnh Long", province2025: "Vĩnh Long", lat: 10.253, lon: 105.972, coastal: 0 },
];

export const STATION_BY_ID: Readonly<Record<string, Station>> = Object.fromEntries(STATIONS.map((s) => [s.id, s]));

/** A display unit on the map: one legacy province, or a merged 2025 province made of several stations. */
export interface Unit {
  id: string;
  name: string;
  members: string[];
}

const LEGACY_UNITS: Unit[] = STATIONS.map((s) => ({ id: s.id, name: s.name, members: [s.id] }));

/**
 * The six provinces after the 2025 merger, with the stations they contain.
 * The new Tay Ninh only has the former Long An station; the former Tay Ninh has none.
 */
export const UNITS_2025: readonly Unit[] = [...new Set(STATIONS.map((s) => s.province2025))].map((name) => ({
  id: name,
  name,
  members: STATIONS.filter((s) => s.province2025 === name).map((s) => s.id),
}));

export function unitsFor(level: BoundaryLevel): Unit[] {
  return level === BoundaryLevel.Legacy ? LEGACY_UNITS : [...UNITS_2025];
}
