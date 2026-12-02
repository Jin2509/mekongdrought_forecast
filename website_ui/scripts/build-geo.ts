// Builds the province geometry for the website map as GeoJSON in longitude/latitude (EPSG:4326).
//
// Run: pnpm geo      (downloads sources into scripts/.cache and writes only to src/data/map/delta.geo.json)
//
// Sources:
//  - OCHA COD-AB VNM v02 (GSO, CC BY-IGO): detailed coastline, the 34 provinces of 2025.
//  - geoBoundaries gbOpen VNM ADM1 (2008 boundaries, public domain): the 13 pre-merger provinces.
//  - OpenStreetMap via Overpass (ODbL): main river branches.
//
// Method: each 2025 COD province is split among the old provinces it contains (intersected with the old
// boundaries; leftover coast and islands go to the nearest old province). The 13 old provinces therefore
// follow the COD coastline exactly, with no gaps or overlaps.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { area, buffer, difference, featureCollection, intersect, union } from "@turf/turf";
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";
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
const OVERPASS = "https://overpass-api.de/api/interpreter";
const RIVER_QUERY = `[out:json][timeout:120];(
  way["waterway"="river"]["name"~"Sông (Tiền|Hậu|Hàm Luông|Cổ Chiên|Mỹ Tho|Ba Lai|Vàm Cỏ|Cửa Đại|Cửa Tiểu)$"](8.3,104.2,11.3,107.1);
  way["waterway"="river"]["name"~"Mekong|Mê Kông|Cửu Long|Bassac|Sông Hậu"](8.3,104.2,11.3,107.1);
);out geom;`;

// curl is used because HDX rejects Node's HTTP client. Overpass requires an identifiable User-Agent, so requests
// with a `form` (Overpass only) send the project name. Downloads go to a temp file so a failure leaves no broken cache.
function download(url: string, file: string, form?: Record<string, string>) {
  const path = `${CACHE}/${file}`;
  if (existsSync(path)) return path;
  console.log(`downloading ${file}…`);
  const data = Object.entries(form ?? {}).flatMap(([k, v]) => ["-A", "mekodrought-web-build", "--data-urlencode", `${k}=${v}`]);
  execFileSync("curl", ["-fsSL", "--retry", "2", "-o", `${path}.part`, ...data, url], { stdio: "inherit" });
  renameSync(`${path}.part`, path);
  return path;
}

type Geom = Polygon | MultiPolygon;
type F = Feature<Geom, Record<string, unknown>>;
const readFC = (p: string) => JSON.parse(readFileSync(p, "utf-8")) as FeatureCollection<Geom, Record<string, unknown>>;
const norm = (s: unknown) => String(s).normalize("NFC").trim();
const inter = (a: F, b: F) => intersect(featureCollection([a, b])) as F | null;
const diff = (a: F, b: F) => difference(featureCollection([a, b])) as F | null;
const unite = (fs: F[]) => (fs.length > 1 ? (union(featureCollection(fs)) as F) : fs[0]);

// ------------------------------------------------------------------ download sources
const codZip = download(COD_ZIP, "cod.zip");
if (!existsSync(`${CACHE}/vnm_admin1.geojson`)) execFileSync("unzip", ["-o", "-q", codZip, "-d", CACHE]);
const gbVnm = download(GB_VNM, "gb_vnm.geojson");
const riversRaw = download(OVERPASS, "rivers_osm.json", { data: RIVER_QUERY });

// ------------------------------------------------------------------ simplify COD (the original is 47 MB)
const COD_DELTA = `${CACHE}/cod_simple.geojson`;
if (!existsSync(COD_DELTA)) {
  console.log("simplifying COD…");
  await mapshaper.runCommands(
    `-i ${CACHE}/vnm_admin1.geojson -simplify interval=70 keep-shapes -clean -filter-islands min-area=0.15km2 -o ${COD_DELTA} format=geojson`,
  );
}
// ------------------------------------------------------------------ split 2025 provinces into old provinces
const cod = new Map(readFC(COD_DELTA).features.map((f) => [norm(f.properties.adm1_name), f as F]));
const old = new Map(readFC(gbVnm).features.map((f) => [norm(f.properties.shapeName), f as F]));
const COD_UNITS: Record<string, string> = {
  "An Giang": "An Giang", "Ca Mau": "Cà Mau", "Can Tho city": "Cần Thơ", "Dong Thap": "Đồng Tháp",
  "Tay Ninh": "Tây Ninh", "Vinh Long": "Vĩnh Long",
};
const OLD_TN = "__TN_CU"; // the former Tay Ninh: no station, background only.

function partition(unit: F, members: { id: string; poly: F }[]) {
  const pieces = new Map<string, F[]>(members.map((m) => [m.id, []]));
  let rest: F | null = unit;
  for (const m of members) {
    const part = inter(unit, m.poly);
    if (part) pieces.get(m.id)!.push(part);
    if (rest && part) rest = diff(rest, part);
  }
  // Leftover coast and islands: grow all old provinces outward together so errors at shared edges stay smallest.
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
  if (!u) throw new Error(`COD is missing ${codName}`);
  const members = STATIONS.filter((s) => s.province2025 === unitName).map((s) => {
    const poly = old.get(norm(s.name));
    if (!poly) throw new Error(`geoBoundaries is missing ${s.name}`);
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

// ------------------------------------------------------------------ shared topology so neighbours share edges
const PIECES = `${CACHE}/pieces.geojson`;
const TOPO = `${CACHE}/pieces.topo.json`;
writeFileSync(PIECES, JSON.stringify(featureCollection(units)));
await mapshaper.runCommands(
  `-i ${PIECES} snap -clean gap-fill-area=2km2 -simplify interval=130 keep-shapes -clean -o ${TOPO} format=topojson quantization=1000000`,
);
const topo = JSON.parse(readFileSync(TOPO, "utf-8")) as Topology;
const obj = Object.values(topo.objects)[0] as GeometryCollection<{ id: string; unit: string; kind: string }>;
const props = (g: unknown) => (g as { properties: { id: string; unit: string; kind: string } }).properties;

// ------------------------------------------------------------------ GeoJSON output for the WebGL map
/** Four decimals is about 11 m at this latitude, below the 130 m simplification interval. */
const round = (v: number) => Math.round(v * 1e4) / 1e4;
const roundCoordinates = <T,>(value: T): T =>
  JSON.parse(JSON.stringify(value, (_key, v) => (typeof v === "number" ? round(v) : v))) as T;

function labelOf(geom: Geom): [number, number] {
  // Label anchor: the pole of inaccessibility of the largest part, which unlike the centroid never falls outside the shape.
  const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
  let best: number[][][] = polys[0];
  let bestArea = -1;
  for (const p of polys) {
    const a = area({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: p } });
    if (a > bestArea) { bestArea = a; best = p; }
  }
  const [x, y] = polylabel(best, 0.001);
  return [round(x), round(y)];
}

const unitFeature = (id: string, name: string, geometry: Geom, members: string[]) => ({
  type: "Feature" as const,
  properties: { id, name, members, label: labelOf(geometry) },
  geometry: roundCoordinates(geometry),
});

const geoms = obj.geometries;
const deltaGeoms = geoms.filter((g) => props(g).kind === "delta");
const units13 = featureCollection(STATIONS.map((s) =>
  unitFeature(s.id, s.name, merge(topo, deltaGeoms.filter((x) => props(x).id === s.id) as never) as Geom, [s.id])));
const names2025 = [...new Set(STATIONS.map((s) => s.province2025))];
const units6 = featureCollection(names2025.map((n) =>
  unitFeature(n, n, merge(topo, deltaGeoms.filter((x) => props(x).unit === n) as never) as Geom,
    STATIONS.filter((s) => s.province2025 === n).map((s) => s.id))));
const isDelta = (g: unknown) => props(g).kind === "delta";
const lineFeature = (kind: string, geometry: unknown) => ({ type: "Feature" as const, properties: { kind }, geometry: roundCoordinates(geometry) });
const boundaries = featureCollection([
  lineFeature("legacy", mesh(topo, obj as never, (a, b) => a !== b && isDelta(a) && isDelta(b) && props(a).unit === props(b).unit)),
  lineFeature("merged", mesh(topo, obj as never, (a, b) => a !== b && isDelta(a) && isDelta(b) && props(a).unit !== props(b).unit)),
  lineFeature("outline", mesh(topo, obj as never, (a, b) => a === b ? isDelta(a) : isDelta(a) !== isDelta(b))),
] as never);

// Rivers: grouped by name, very short segments dropped.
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
const rivers = roundCoordinates(JSON.parse(readFileSync(RIVERS_S, "utf-8")) as FeatureCollection);

const delta = {
  /** [[west, south], [east, north]] of the area the map may show. */
  bounds: [[103.42, 8.32], [107.12, 11.2]],
  units13,
  units6,
  boundaries,
  rivers,
  // Only the two seas are named: the map shows the delta alone and leaves out neighbouring land.
  places: [
    { name: "Biển Đông", kind: "sea", at: [106.85, 9.05] },
    { name: "Vịnh Thái Lan", kind: "sea", at: [104.05, 9.3] },
  ],
};
writeFileSync(`${OUT}/delta.geo.json`, JSON.stringify(delta));

console.log("delta.geo.json", `${Math.round(readFileSync(`${OUT}/delta.geo.json`).length / 1024)} KB`);
