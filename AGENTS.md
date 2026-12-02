# AGENTS.md

Operating rules for AI agents and contributors working in `website_ui`.
These rules are binding. When existing code conflicts with them, refactor the touched code toward these rules; do not copy the old pattern.

## 1. Project Context

- Framework: Next.js (App Router) with TypeScript, CSS Modules, ECharts.
- Rendering: static export (`output: 'export'`, build output in `out/`). No server runtime exists in production.
- Domain: drought and salinity intrusion forecasting for the Mekong Delta (SRI, SPEI, SHAP, provinces, stations).
- Package manager: `pnpm` only.

Static export constraints (never violate):
- No Route Handlers (`app/**/route.ts`), Server Actions, middleware, cookies, headers, or ISR.
- Dynamic segments require `generateStaticParams`.
- `next/image` must use `unoptimized` or a static loader.
- All data access goes through `src/lib/api` (HTTP client or mock), never direct `fetch` inside components.

## 2. Target Directory Structure

Structure follows a feature-first layout with strict layering, aligned with Microsoft TypeScript coding guidelines and the Fluent UI component folder convention (one folder per component, co-located types/styles, barrel `index.ts`).

```
website_ui/
├── AGENTS.md
├── next.config.ts
├── eslint.config.mjs
├── tsconfig.json
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
├── public/                     # Static assets served as-is
│   └── brand/
├── scripts/                    # Build-time data/geo generation (Node only, never imported by src/)
│   ├── build-data.ts
│   ├── build-geo.ts
│   └── shims.d.ts
└── src/
    ├── app/                    # Routing layer only: thin route files, metadata, layouts
    │   ├── (content)/
    │   │   ├── advice/page.tsx
    │   │   ├── community/page.tsx
    │   │   ├── model/page.tsx
    │   │   └── layout.tsx
    │   ├── layout.tsx
    │   ├── page.tsx
    │   ├── not-found.tsx
    │   ├── not-found.module.css
    │   ├── manifest.ts
    │   ├── icon.svg
    │   ├── apple-icon.png
    │   └── opengraph-image.png
    ├── components/             # Shared, feature-agnostic UI
    │   ├── brand/              # Logo, Mascot
    │   ├── charts/             # Chart, EChart, theme.ts
    │   ├── common/             # Composite widgets reused by 2+ features (IssuePicker, ScaleList)
    │   ├── layout/             # SiteHeader, SiteFooter, MainNav, MobileTabs, PageContainer, PageHeader
    │   └── ui/                 # Primitives: Button, Card, Field, Select, Segmented, Icon, Skeleton...
    ├── config/                 # App-wide static configuration (site.ts, navigation.ts)
    ├── data/                   # Generated JSON produced by scripts/ (read-only at runtime)
    ├── features/               # Vertical slices; one folder per product area
    │   └── <featureName>/
    │       ├── components/     # Feature-private components (one folder each)
    │       ├── hooks/          # Feature-private hooks
    │       ├── charts/         # ECharts option builders (pure functions)
    │       ├── lib/            # Feature-private pure logic
    │       ├── constants.ts    # Feature constants (optional)
    │       ├── types.ts        # Feature types (optional)
    │       └── index.ts        # Public API of the feature (the only allowed import entry)
    ├── lib/                    # Framework-agnostic shared logic
    │   ├── api/                # HTTP client, DTO types, mock implementation
    │   ├── domain/             # Domain models, calculations, enums
    │   │   └── enums/          # Shared enums, one enum per file
    │   ├── hooks/              # Generic React hooks (useAsync, usePopover, ...)
    │   └── utils/              # Generic pure helpers (format, math)
    ├── locales/
    │   └── vi/                 # Vietnamese display text, including enum labels
    │       ├── enumLabels.ts
    │       └── index.ts
    └── styles/                 # globals.css, tokens.css
```

Current feature slices: `advice`, `community`, `forecast`, `model`. The home route (`app/page.tsx`) renders the `forecast` feature.

### 2.1 Component folder convention

```
ComponentName/
├── ComponentName.tsx          # Component implementation (default: named export)
├── ComponentName.module.css   # Styles (only if the component has styles)
├── ComponentName.types.ts     # Props and public types (when props are exported or exceed ~5 fields)
├── ComponentName.test.tsx     # Tests (when present)
└── index.ts                   # export { ComponentName } from './ComponentName'; export type { ... }
```

- One component per folder. Sub-components used only by the parent stay in the same folder (e.g. `MapControls/LayerSwitch.tsx`, `MapControls/Timeline.tsx`) and are not re-exported from `index.ts` unless used elsewhere.
- Group components inside a feature by sub-area when there are more than ~6 (as in `forecast/components/{detail,map,overview}`).

### 2.2 Layering and import rules

Allowed dependency direction (left may import right, never the reverse):

```
app  ->  features  ->  components  ->  lib  ->  (config, data, locales, styles)
```

- `app/` imports only from `@/features/<name>` (barrel), `@/components/layout`, and `@/config`. Route files contain no business logic: they export `metadata` and render one feature page component.
- A feature imports another feature only through its `index.ts`. Deep imports such as `@/features/forecast/components/...` from outside `forecast` are forbidden.
- `components/` and `lib/` never import from `features/` or `app/`.
- `lib/` never imports React components. `lib/hooks` is the only `lib` folder allowed to import React.
- `scripts/` is never imported from `src/`.
- Always use the `@/` alias for cross-folder imports; use relative imports only within the same component or feature folder.
- Placement rule: code used by one feature lives in that feature; it moves to `components/` or `lib/` only once a second feature needs it.

### 2.3 Repository hygiene

- `out/`, `.next/`, `tsconfig.tsbuildinfo`, `.venv/`, and `node_modules/` must be in `.gitignore` and never committed or edited by hand.
- Keep only `pnpm-lock.yaml`. Remove `package-lock.json`.
- Files in `src/data/` are generated by `scripts/build-*.ts`. Change the script, then regenerate; never hand-edit generated JSON.

## 3. Naming Conventions

All identifiers are English. Vietnamese is allowed only inside string literals that are user-facing copy (see Section 5). Do not use Vietnamese words, with or without diacritics, in identifiers (`tinhTrang`, `hanHan`, `doMan` are forbidden).

Route folders are public URL slugs and follow the same English rule, named after the feature they render (`advice`, `community`, `model`). File and folder names are always English.

| Element | Case | Example |
| --- | --- | --- |
| Component, type, interface, enum, class | PascalCase | `ProvinceRow`, `ForecastHorizon`, `UnitDetail` |
| Enum member | PascalCase | `DroughtLevel.Severe` |
| Function, method, variable, parameter, property | camelCase | `computeSri`, `selectedProvince` |
| Hook | camelCase with `use` prefix | `useForecastParams` |
| Boolean | `is`/`has`/`can`/`should` prefix | `isLoading`, `hasError` |
| Event handler prop / implementation | `on*` / `handle*` | `onSelect`, `handleSelect` |
| Module-level immutable constant | UPPER_SNAKE_CASE | `DEFAULT_HORIZON_MONTHS`, `DROUGHT_LEVEL_LABELS` |
| Component file and folder | PascalCase | `SalinityCards/SalinityCards.tsx` |
| Non-component file | camelCase | `regionSummary.ts`, `useMapZoom.ts` |
| CSS Module class | camelCase | `.panelHeader` |
| Route folder | kebab-case | `advice`, `data-sources` |

Additional rules (from Microsoft TypeScript coding guidelines):
- Do not prefix interfaces with `I` or types with `T`.
- Do not use `_` as a prefix for private or unused members.
- Use whole words; avoid abbreviations except established domain acronyms. Acronyms are cased as words: `SriMeter`, `ShapChart`, `speiValue`, `apiClient` (not `SRIMeter`, `APIClient`).
- Prefer `undefined` over `null` for absent values in app code; DTOs may keep `null` when the API returns it.
- Use `type` for unions and props; use `interface` for object contracts that may be extended.
- One exported default per file is forbidden; use named exports everywhere except where Next.js requires a default export (`page.tsx`, `layout.tsx`, `not-found.tsx`, `manifest.ts`).

## 4. Enums and Vietnamese Labels

Enums are English. Their Vietnamese display text lives in `src/locales/vi/enumLabels.ts` as an exhaustive `Record`, so adding an enum member without a translation is a compile error.

### 4.1 Declaring an enum

- Use string enums with English, lowercase kebab-case or camelCase values that match the API/data contract. Never use numeric enums or `const enum` (`const enum` breaks under `isolatedModules`).
- One enum per file, file named after the enum in camelCase.
- Shared enums: `src/lib/domain/enums/`. Feature-only enums: `src/features/<name>/types.ts`.

```ts
// src/lib/domain/enums/droughtLevel.ts
export enum DroughtLevel {
  None = 'none',
  Mild = 'mild',
  Moderate = 'moderate',
  Severe = 'severe',
  Extreme = 'extreme',
}
```

```ts
// src/lib/domain/enums/index.ts
export { DroughtLevel } from './droughtLevel';
export { SalinityLevel } from './salinityLevel';
export { MapLayer } from './mapLayer';
```

### 4.2 Translating an enum

```ts
// src/locales/vi/enumLabels.ts
import { DroughtLevel, MapLayer, SalinityLevel } from '@/lib/domain/enums';

export const DROUGHT_LEVEL_LABELS: Readonly<Record<DroughtLevel, string>> = {
  [DroughtLevel.None]: 'Không hạn',
  [DroughtLevel.Mild]: 'Hạn nhẹ',
  [DroughtLevel.Moderate]: 'Hạn vừa',
  [DroughtLevel.Severe]: 'Hạn nặng',
  [DroughtLevel.Extreme]: 'Hạn đặc biệt nghiêm trọng',
};

export const SALINITY_LEVEL_LABELS: Readonly<Record<SalinityLevel, string>> = {
  [SalinityLevel.Low]: 'Mặn thấp',
  [SalinityLevel.Medium]: 'Mặn trung bình',
  [SalinityLevel.High]: 'Mặn cao',
};

export const MAP_LAYER_LABELS: Readonly<Record<MapLayer, string>> = {
  [MapLayer.Drought]: 'Hạn hán',
  [MapLayer.Salinity]: 'Xâm nhập mặn',
};
```

### 4.3 Usage rules

- Components render enum text only through the label map: `DROUGHT_LEVEL_LABELS[level]`. Never `switch` on an enum to return Vietnamese text inside a component.
- Never compare against raw string literals (`level === 'severe'`); compare against members (`level === DroughtLevel.Severe`).
- Parse untrusted values (URL params, JSON, API) with a type guard in `lib/domain`, never with an `as` cast:

```ts
export function isDroughtLevel(value: unknown): value is DroughtLevel {
  return Object.values(DroughtLevel).includes(value as DroughtLevel);
}
```

- Option lists for `Select`/`Segmented` are derived from the enum and the label map, not hand-written:

```ts
export const DROUGHT_LEVEL_OPTIONS = Object.values(DroughtLevel).map((value) => ({
  value,
  label: DROUGHT_LEVEL_LABELS[value],
}));
```

- Existing string-literal unions and ad-hoc label objects in `features/forecast/types.ts`, `lib/domain/scales.ts`, `lib/domain/sri.ts`, and `features/advice` filters must be migrated to this pattern when touched.

## 5. User-facing Text

- Identifiers, comments, logs, error messages thrown in code, and test names: English.
- UI copy shown to users: Vietnamese, stored in one of:
  - `src/locales/vi/` for reusable labels (enums, units, common actions, navigation).
  - `src/features/<name>/content.ts` for long-form, feature-specific copy (as in `community/content.ts`).
  - `src/config/navigation.ts` and `src/config/site.ts` for navigation and site metadata.
- Short one-off strings directly in JSX are allowed only inside feature components and only when not reused.
- Number and date formatting goes through `src/lib/utils/format.ts` using the `vi-VN` locale. Do not call `toLocaleString` ad hoc in components.

## 6. Comments and Documentation

- English only.
- Explain why, not what. Do not restate obvious code.
- Exported functions in `lib/` and chart builders in `features/*/charts/` that encode domain formulas (SRI, SPEI, thresholds, aggregation) must have a JSDoc block describing inputs, units, and the formula or source of thresholds.
- Forbidden in code and comments:
  - `TODO`, `FIXME`, `HACK`, or placeholder implementations.
  - Ticket/issue IDs, URLs to trackers or internal documents, author names, dates.
  - Commented-out code.
  - Emojis.
- Use `@deprecated` JSDoc tags when keeping an API temporarily during a migration, and remove the API in the same refactor series.

## 7. Component and Hook Rules

- Function components only, typed props via `ComponentNameProps` exported from `ComponentName.types.ts` or the component file.
- Add `'use client'` only on components that use state, effects, browser APIs, or event handlers. Keep page shells and static sections as Server Components.
- Data loading lives in hooks (`useForecastData`, `useUnitDetail`), which call `@/lib/api`. Components receive data via props or hooks; they do not call `fetch`.
- URL state (selected province, month, layer) is managed only via the feature's `use*Params` hook.
- Chart option builders in `charts/` are pure functions `(input) => EChartsOption` with no React imports.
- Styling uses CSS Modules and design tokens from `styles/tokens.css`. No inline hex colors, no hard-coded spacing values that exist as tokens.
- Accessibility: every interactive element is keyboard reachable and has an accessible name; icon-only buttons require `aria-label` (Vietnamese text from locales).

## 8. TypeScript Rules

- `strict: true`. No `any`; use `unknown` and narrow.
- No non-null assertions (`!`) except on values guaranteed by a preceding check in the same scope.
- Explicit return types on exported functions in `lib/` and `features/*/lib/`.
- Import types with `import type`.
- Barrel `index.ts` files contain only re-exports.

## 9. Refactor Procedure

When asked to refactor toward this structure, work in this order and keep each step independently buildable:

1. Hygiene: update `.gitignore` (Section 2.3), remove `package-lock.json`.
2. Create `src/lib/domain/enums/` and `src/locales/vi/`; migrate string unions and label objects to enums plus label maps (Section 4).
3. Normalize every feature to the slice layout (Section 2), add or fix each feature `index.ts`, and replace deep cross-feature imports with barrel imports.
4. Move code to the correct layer by usage count (Section 2.2 placement rule).
5. Rename any non-English identifiers and files.
6. Remove forbidden comments (Section 6) and add required JSDoc.

Rules during refactors:
- Moves and renames must not change behavior. Do not mix logic changes into a move.
- Do not touch unrelated code.
- After each step run, and require a clean result from:

```
pnpm lint
pnpm exec tsc --noEmit
pnpm build
```

## 10. Git

- Agents never run `git commit` or `git push`.
- After changes, propose a Conventional Commits command for the user to run manually, for example:

```
git commit -m "refactor(forecast): migrate drought levels to DroughtLevel enum with vi labels"
```