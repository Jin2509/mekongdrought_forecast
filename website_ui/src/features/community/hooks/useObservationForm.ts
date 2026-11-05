"use client";

import { useState } from "react";
import { STATIONS } from "@/lib/domain/stations";
import { OBSERVATION_KINDS } from "../content";

const EMPTY = { province: "BT", kind: OBSERVATION_KINDS[0], when: "", place: "", salinity: "", note: "" };
export type ObservationField = keyof typeof EMPTY;

/** Giữ nội dung biểu mẫu và soạn thành văn bản gửi đi. */
export function useObservationForm() {
  const [fields, setFields] = useState(EMPTY);
  const set = (key: ObservationField, value: string) => setFields((f) => ({ ...f, [key]: value }));

  const name = STATIONS.find((s) => s.id === fields.province)!.name;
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

  return { fields, set, report };
}
