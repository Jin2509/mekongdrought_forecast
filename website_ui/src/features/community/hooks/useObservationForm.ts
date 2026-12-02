"use client";

import { useState } from "react";
import { STATION_BY_ID } from "@/lib/domain/stations";
import { OBSERVATION_KINDS } from "../content";

const EMPTY_FIELDS = { province: "BT", kind: OBSERVATION_KINDS[0], when: "", place: "", salinity: "", note: "" };

export type ObservationFields = typeof EMPTY_FIELDS;
export type ObservationField = keyof ObservationFields;

export interface ObservationForm {
  fields: ObservationFields;
  setField: (key: ObservationField, value: string) => void;
  report: string;
}

/**
 * Holds the observation form and formats it as plain text. The site has no server to receive reports,
 * so the text is meant to be copied or shared to an extension officer.
 */
export function useObservationForm(): ObservationForm {
  const [fields, setFields] = useState(EMPTY_FIELDS);
  const setField = (key: ObservationField, value: string) => setFields((current) => ({ ...current, [key]: value }));

  const name = STATION_BY_ID[fields.province]?.name ?? fields.province;
  const report = [
    `[Quan sát] ${name}: ${fields.kind}`,
    "",
    `- Tỉnh (địa giới cũ): ${name}`,
    `- Loại quan sát: ${fields.kind}`,
    `- Thời gian: ${fields.when || "(chưa ghi)"}`,
    `- Xã, huyện hoặc tên sông, kênh: ${fields.place || "(chưa ghi)"}`,
    `- Độ mặn đo được (‰): ${fields.salinity || "(không đo)"}`,
    "",
    "Mô tả:",
    fields.note || "(chưa ghi)",
  ].join("\n");

  return { fields, setField, report };
}
