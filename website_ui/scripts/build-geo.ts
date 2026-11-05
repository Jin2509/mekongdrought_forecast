// Dựng hình học bản đồ cho website: đường SVG đã chiếu sẵn, không cần thư viện bản đồ khi chạy.
//
// Chạy: npm run geo      (tự tải nguồn về scripts/.cache, chỉ ghi vào src/data/map/)
//
// Nguồn:
//  - OCHA COD-AB VNM v02 (GSO, 25/09/2025, CC BY-IGO): bờ biển chi tiết, 34 tỉnh/thành 2025.
//  - geoBoundaries gbOpen VNM ADM1 (địa giới 2008, public domain): ranh giới 13 tỉnh cũ.
//  - geoBoundaries gbOpen KHM ADM0 (ODbL): nền Campuchia.
//  - OpenStreetMap qua Overpass (ODbL): các nhánh sông chính.
//
// Cách ghép: mỗi tỉnh 2025 của COD được chia cho các tỉnh cũ thuộc về nó (giao với ranh giới cũ, phần dư
// ven biển/đảo gán cho tỉnh cũ gần nhất). Nhờ vậy 13 tỉnh cũ khớp đúng bờ biển COD, không hở, không chồng.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { area, buffer, difference, featureCollection, intersect, rewind, union } from "@turf/turf";
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";
import { geoMercator, geoPath, type GeoPermissibleObjects } from "d3-geo";
import mapshaper from "mapshaper";
import polylabel from "polylabel";
import { merge, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { STATIONS } from "../src/lib/domain/stations";

const here = new URL(".", import.meta.url).pathname;
const CACHE = `${here}.cache`;
const OUT = `${here}../src/data/map`;
mkdirSync(CACHE, { recursive: true });
mkdirSync(OUT, { recursive: true });

const COD_ZIP =
  "https://data.humdata.org/dataset/3cb544a9-9d04-4f54-94e2-93230efd8ceb/resource/048a6012-a8c2-4fa9-be87-cb6c01e9afbf/download/vnm_admin_boundaries.geojson.zip";
const GB_VNM =
  "https://github.com/wmgeolab/geoBoundaries/raw/9469f09/releaseData/gbOpen/VNM/ADM1/geoBoundaries-VNM-ADM1.geojson";
const GB_KHM =
  "https://github.com/wmgeolab/geoBoundaries/raw/9469f09/releaseData/gbOpen/KHM/ADM0/geoBoundaries-KHM-ADM0_simplified.geojson";
const OVERPASS = "https://overpass-api.de/api/interpreter";
const RIVER_QUERY = `[out:json][timeout:120];(
  way["waterway"="river"]["name"~"Sông (Tiền|Hậu|Hàm Luông|Cổ Chiên|Mỹ Tho|Ba Lai|Vàm Cỏ|Cửa Đại|Cửa Tiểu)$"](8.3,104.2,11.3,107.1);
  way["waterway"="river"]["name"~"Mekong|Mê Kông|Cửu Long|Bassac|Sông Hậu"](8.3,104.2,11.3,107.1);
);out geom;`;

// Dùng curl vì HDX từ chối HTTP client của Node. Overpass thì yêu cầu User-Agent nhận diện được, nên có `form`
// (chỉ Overpass dùng) sẽ kèm tên dự án. Tải vào file tạm để lần lỗi không để lại cache hỏng.
function download(url: string, file: string, form?: Record<string, string>) {
  const path = `${CACHE}/${file}`;
  if (existsSync(path)) return path;
  console.log(`tải ${file}…`);
  const data = Object.entries(form ?? {}).flatMap(([k, v]) => ["-A", "mekodrought-web-build", "--data-urlencode", `${k}=${v}`]);
  execFileSync("curl", ["-fsSL", "--retry", "2", "-o", `${path}.part`, ...data, url], { stdio: "inherit" });
  renameSync(`${path}.part`, path);
  return path;
}

type Geom = Polygon | MultiPolygon;
type F = Feature<Geom, Record<string, unknown>>;
const readFC = (p: string) => JSON.parse(readFileSync(p, "utf-8")) as FeatureCollection<Geom, Record<string, unknown>>;
// d3-geo làm việc trên mặt cầu: vòng ngoài phải theo chiều kim đồng hồ, ngược lại đa giác sẽ phủ cả địa cầu.
const forD3 = (fc: FeatureCollection<Geom, Record<string, unknown>>) =>
  rewind(fc, { reverse: true }) as unknown as GeoPermissibleObjects;
const norm = (s: unknown) => String(s).normalize("NFC").trim();
const inter = (a: F, b: F) => intersect(featureCollection([a, b])) as F | null;
const diff = (a: F, b: F) => difference(featureCollection([a, b])) as F | null;
const unite = (fs: F[]) => (fs.length > 1 ? (union(featureCollection(fs)) as F) : fs[0]);

// ------------------------------------------------------------------ tải nguồn
const codZip = download(COD_ZIP, "cod.zip");
if (!existsSync(`${CACHE}/vnm_admin1.geojson`)) execFileSync("unzip", ["-o", "-q", codZip, "-d", CACHE]);
const gbVnm = download(GB_VNM, "gb_vnm.geojson");
const gbKhm = download(GB_KHM, "gb_khm.geojson");
const riversRaw = download(OVERPASS, "rivers_osm.json", { data: RIVER_QUERY });

// ------------------------------------------------------------------ làm gọn COD (bản gốc 47 MB)
const COD_DELTA = `${CACHE}/cod_simple.geojson`;
if (!existsSync(COD_DELTA)) {
  console.log("rút gọn COD…");
  await mapshaper.runCommands(
    `-i ${CACHE}/vnm_admin1.geojson -simplify interval=70 keep-shapes -clean -filter-islands min-area=0.15km2 -o ${COD_DELTA} format=geojson`,
  );
}
// ------------------------------------------------------------------ chia tỉnh 2025 cho các tỉnh cũ
const cod = new Map(readFC(COD_DELTA).features.map((f) => [norm(f.properties.adm1_name), f as F]));
const old = new Map(readFC(gbVnm).features.map((f) => [norm(f.properties.shapeName), f as F]));
const COD_UNITS: Record<string, string> = {
  "An Giang": "An Giang", "Ca Mau": "Cà Mau", "Can Tho city": "Cần Thơ", "Dong Thap": "Đồng Tháp",
  "Tay Ninh": "Tây Ninh", "Vinh Long": "Vĩnh Long",
};
const OLD_TN = "__TN_CU"; // phần Tây Ninh cũ: không có trạm, chỉ làm nền.

function partition(unit: F, members: { id: string; poly: F }[]) {
  const pieces = new Map<string, F[]>(members.map((m) => [m.id, []]));
  let rest: F | null = unit;
  for (const m of members) {
    const part = inter(unit, m.poly);
    if (part) pieces.get(m.id)!.push(part);
    if (rest && part) rest = diff(rest, part);
  }
  // Phần dư (dải ven biển, đảo): lan dần từ ranh cũ, các tỉnh cùng lớn lên để lỗi ở chỗ giáp nhau là nhỏ nhất.
  for (const km of [1, 2, 4, 8, 16, 40, 100]) {
    if (!rest) break;
    for (const m of members) {
      if (!rest) break;
      const grown = buffer(m.poly, km, { units: "kilometers" }) as F;
      const part = inter(rest, grown);
      if (part) {
        pieces.get(m.id)!.push(part);
        rest = diff(rest, part);
      }
    }
  }
  return new Map([...pieces].map(([id, fs]) => [id, unite(fs)]));
}

const units: F[] = [];
for (const [codName, unitName] of Object.entries(COD_UNITS)) {
  const u = cod.get(codName);
  if (!u) throw new Error(`COD thiếu ${codName}`);
  const members = STATIONS.filter((s) => s.province2025 === unitName).map((s) => {
    const poly = old.get(norm(s.name));
    if (!poly) throw new Error(`geoBoundaries thiếu ${s.name}`);
    return { id: s.id, poly };
  });
  if (unitName === "Tây Ninh") members.push({ id: OLD_TN, poly: old.get("Tây Ninh")! });
  for (const [id, f] of partition(u, members)) {
    units.push({ type: "Feature", geometry: f.geometry, properties: { id, unit: unitName, kind: id === OLD_TN ? "context" : "delta" } });
  }
}
for (const name of ["Ho Chi Minh city", "Dong Nai", "Lam Dong"]) {
  units.push({ type: "Feature", geometry: cod.get(name)!.geometry, properties: { id: name, unit: name, kind: "context" } });
}

// ------------------------------------------------------------------ topology chung để ranh giới dùng chung cạnh
const PIECES = `${CACHE}/pieces.geojson`;
const TOPO = `${CACHE}/pieces.topo.json`;
writeFileSync(PIECES, JSON.stringify(featureCollection(units)));
await mapshaper.runCommands(
  `-i ${PIECES} snap -clean gap-fill-area=2km2 -simplify interval=130 keep-shapes -clean -o ${TOPO} format=topojson quantization=1000000`,
);
const topo = JSON.parse(readFileSync(TOPO, "utf-8")) as Topology;
const obj = Object.values(topo.objects)[0] as GeometryCollection<{ id: string; unit: string; kind: string }>;
const props = (g: unknown) => (g as { properties: { id: string; unit: string; kind: string } }).properties;

// ------------------------------------------------------------------ chiếu về toạ độ SVG
const W = 1000;
const FRAME: [[number, number], [number, number]] = [[103.42, 8.32], [107.12, 11.2]];
const projection = geoMercator().fitWidth(W, {
  type: "MultiPoint",
  coordinates: [FRAME[0], FRAME[1]],
} as GeoPermissibleObjects);
const H = Math.round(projection(FRAME[0])![1] - projection(FRAME[1])![1]) + Math.round(projection(FRAME[1])![1]);
const path = geoPath(projection).digits(1);
const d = (g: GeoPermissibleObjects) => path(g) ?? "";

function labelOf(geom: GeoPermissibleObjects): [number, number] {
  // Tâm nhãn: điểm "xa biên nhất" của mảnh lớn nhất, không rơi ra ngoài hình như trọng tâm.
  const g = geom as Geom;
  const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  let best: number[][][] = polys[0];
  let bestArea = -1;
  for (const p of polys) {
    const a = area({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: p } });
    if (a > bestArea) { bestArea = a; best = p; }
  }
  const projected = best.map((ring) => ring.map((c) => projection(c as [number, number])!));
  const [x, y] = polylabel(projected, 1);
  return [Math.round(x), Math.round(y)];
}

const geoms = obj.geometries;
const deltaGeoms = geoms.filter((g) => props(g).kind === "delta");
const units13 = STATIONS.map((s) => {
  const g = merge(topo, deltaGeoms.filter((x) => props(x).id === s.id) as never);
  return { id: s.id, name: s.name, d: d(g), label: labelOf(g) };
});
const names2025 = [...new Set(STATIONS.map((s) => s.province2025))];
const units6 = names2025.map((n) => {
  const g = merge(topo, deltaGeoms.filter((x) => props(x).unit === n) as never);
  return { id: n, name: n, d: d(g), label: labelOf(g), members: STATIONS.filter((s) => s.province2025 === n).map((s) => s.id) };
});
const isDelta = (g: unknown) => props(g).kind === "delta";
const lines13 = mesh(topo, obj as never, (a, b) => a !== b && isDelta(a) && isDelta(b) && props(a).unit === props(b).unit);
const lines6 = mesh(topo, obj as never, (a, b) => a !== b && isDelta(a) && isDelta(b) && props(a).unit !== props(b).unit);
const outline = mesh(topo, obj as never, (a, b) => a === b ? isDelta(a) : isDelta(a) !== isDelta(b));
const contextLand = merge(topo, geoms.filter((g) => !isDelta(g)) as never);
const contextLines = mesh(topo, obj as never, (a, b) => a !== b && !isDelta(a) && !isDelta(b));

// Sông: gom theo tên, bỏ đoạn quá ngắn.
const RIVER_NAMES: [RegExp, string][] = [
  [/Sông Hậu|Bassac/, "Sông Hậu"], [/Sông Tiền|Mekong|Mê Kông|Cửu Long/, "Sông Tiền"],
];
const osm = JSON.parse(readFileSync(riversRaw, "utf-8")) as {
  elements: { tags: { name?: string }; geometry: { lat: number; lon: number }[] }[];
};
const RIVERS = `${CACHE}/rivers.geojson`;
writeFileSync(RIVERS, JSON.stringify(featureCollection(osm.elements.map((e) => ({
  type: "Feature" as const,
  properties: { name: RIVER_NAMES.find(([r]) => r.test(e.tags.name ?? ""))?.[1] ?? e.tags.name ?? "" },
  geometry: { type: "LineString" as const, coordinates: e.geometry.map((p) => [p.lon, p.lat]) },
})))));
const RIVERS_S = `${CACHE}/rivers_simple.geojson`;
await mapshaper.runCommands(`-i ${RIVERS} snap -simplify interval=350 -o ${RIVERS_S} format=geojson`);
const riversFC = JSON.parse(readFileSync(RIVERS_S, "utf-8")) as FeatureCollection;
const rivers = d({ type: "GeometryCollection", geometries: riversFC.features.map((f) => f.geometry) } as GeoPermissibleObjects);

const khm = readFC(gbKhm);
const lon = (v: number) => Math.round(projection([v, 10])![0]);
const lat = (v: number) => Math.round(projection([105, v])![1]);
const [sx0] = projection([105, 10])!;
const km50 = (50 / (111.32 * Math.cos((10 * Math.PI) / 180)));
const [sx1] = projection([105 + km50, 10])!;

const delta = {
  width: W,
  height: H,
  units13,
  units6,
  lines13: d(lines13),
  lines6: d(lines6),
  outline: d(outline),
  contextLand: d(contextLand),
  contextLines: d(contextLines),
  cambodia: d(forD3(khm)),
  rivers,
  graticule: {
    lat: [9, 10, 11].map((v) => ({ v, y: lat(v) })),
    lon: [104, 105, 106, 107].map((v) => ({ v, x: lon(v) })),
  },
  scale50km: Math.round(sx1 - sx0),
  places: [
    { name: "Campuchia", kind: "country", at: projection([104.75, 11.32])!.map(Math.round) },
    { name: "TP. Hồ Chí Minh", kind: "region", at: projection([106.62, 10.72])!.map(Math.round) },
    { name: "Tây Ninh cũ", kind: "region", at: projection([106.15, 11.28])!.map(Math.round) },
    { name: "Đồng Nai", kind: "region", at: projection([107.14, 11.0])!.map(Math.round) },
    { name: "Biển Đông", kind: "sea", at: projection([106.85, 9.05])!.map(Math.round) },
    { name: "Vịnh Thái Lan", kind: "sea", at: projection([104.05, 9.3])!.map(Math.round) },
    { name: "Phú Quốc", kind: "island", at: projection([103.66, 10.2])!.map(Math.round) },
    { name: "Côn Đảo", kind: "island", at: projection([106.6, 8.56])!.map(Math.round) },
  ],
};
writeFileSync(`${OUT}/delta.json`, JSON.stringify(delta));

console.log("delta.json", `${Math.round(readFileSync(`${OUT}/delta.json`).length / 1024)} KB`);
