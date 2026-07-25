[한국어 README](README_KO.md)

# Seoul Subway Analytics

**Live:** https://seoul-subway-analytics.vercel.app
A map-first dashboard built from 11.5 years of Seoul subway tap-in/tap-out records — 2015-01-01 through 2026-06-30, 50 source CSV files, 2,480,294 raw rows aggregated to 2,138,582 station-day rows. A local Python pipeline reduces that to a handful of pre-aggregated JSON files; a Next.js app renders them as an interactive map, a day-of-week comparison, and per-station detail pages. The dashboard answers three questions: which parts of Seoul run on a weekday rhythm and which run on a weekend rhythm, how that rhythm changed between 2019 and 2026, and what happened to nearby stations when a new line opened.

## Findings

Three questions, stated at the strength the data actually supports.

### E — The functional map: weekday city vs. weekend city

The Saturday index (`median Saturday volume ÷ mean of Mon–Fri daily medians`) spans **0.32 to 4.74 across 459 stations** — a 15-fold range, and the strongest signal in the dataset.

| Type | Example stations | Sat/weekday | Sun/weekday |
|------|------------------|-------------|-------------|
| Weekend-dominant | 경마공원 (Seoul Racecourse Park) | 4.74 | 5.47 |
| Weekend-dominant | 대공원 / 올림픽공원 | 2.62 / 1.57 | 1.70 / 1.31 |
| Weekday-dominant | 가산디지털단지 / 국회의사당 | 0.32 / 0.32 | 0.23 / 0.33 |
| Weekday-dominant | 역삼 / 남동인더스파크 | 0.35 / 0.35 | 0.23 / 0.25 |

The distribution is heavily skewed: the median Saturday index is **0.726**, and only 30 stations (7.4%) reach 1.0 or above. 328 of 459 stations (71%) fall into a single band, 0.55–0.85. Seoul is overwhelmingly a weekday city, and the map legend shows the actual quartile boundaries so that skew is readable rather than hidden.

Station type names describe what is measured, not land use. The index measures only "how large is Saturday relative to weekdays" — an earlier naming scheme labelled 강남 (Saturday index 0.72) as "residential", which the data does not support.

### B — The weekday rhythm shifted, but the effect is about −1%

**This is a weak result and should be read as one.** Comparing 2019 H1 to 2026 H1 over 426 stations observed in both periods (transfer stations summed across lines, non-working days excluded, same months compared), the median change in day-of-week indices is around −0.010 — roughly one percent. Differences between individual stations are larger than the overall trend.

| Metric | Median | Interquartile range |
|--------|--------|---------------------|
| Δ Monday index | −0.010 | −0.017 ~ −0.003 |
| Δ Friday index | −0.010 | −0.021 ~ +0.003 |
| Δ Saturday index | −0.008 | −0.037 ~ +0.018 |
| Δ Sunday index | −0.002 | −0.028 ~ +0.023 |

What survives the small effect size is consistency of direction:

1. **Monday weakened consistently.** The whole interquartile range is negative and **81.5% of stations declined**. The magnitude is small; the agreement across stations is not.
2. **University-area Fridays weakened mildly.** All **13 of 13** university-adjacent stations declined, with a median of **−0.020** — about twice the overall figure. 안암 0.928→0.870, 인하대 0.957→0.900, 신촌 1.078→1.024, 이대 1.008→0.960.
3. **Leisure hubs gained on Friday.** 올림픽공원 1.064→1.611, 경마공원 3.865→4.348, 여의나루 1.020→1.163, 성수 1.020→1.105.

Two claims were tested and dropped. "Remote work killed Friday commuting" is **not supported** — the median Friday change is −1.0%, which is noise-level. And an earlier reading of a "collapse" in university-area Fridays turned out to be largely a South Chungcheong phenomenon: the largest declines (신창, 아산, 두정, 천안) were all outside the metropolitan area and were removed once the analysis was restricted to Seoul/Gyeonggi/Incheon. The direction held; the word "collapse" did not.

### D — When a new line opened, adjacent stations fell and transfer points gained — but this is a pattern, not a causal number

The Ui-Sinseol line opened on 2017-09-02. Treating it as a natural experiment over 2015-01 to 2019-12 (32 months before, 28 after, stopping short of COVID), with a fixed-effects model `log(monthly volume) ~ treated × post + station FE + year-month FE` and standard errors clustered by station:

| Group | Estimate | 95% CI | p |
|-------|----------|--------|---|
| Treated — existing stations within 1.2 km (미아 0.7 km, 수유 0.8 km, 길음 1.0 km) | **−13.60%** | −16.61 ~ −10.48 | < 0.001 |
| Treated, trend-adjusted | **−9.57%** | | |
| Transfer interchange stations (성신여대입구, 보문, 신설동) | **+9.59%** | | < 0.001 |

Controls: 187 stations at least 4 km away, matched on pre-period size.

**The parallel trends assumption is rejected.** The treated group was already drifting downward relative to controls before the opening, at **−0.108%/month, p = 0.019**. The event study confirms it — pre-period coefficients are significantly positive (−24 months +6.6% [+0.7, +12.4], −12 months +5.7% [+1.1, +10.3]). The structural break at the opening is visible (−1 month 0% → +3 months −7.9%), but it cannot all be attributed to the opening.

Estimates are also sensitive to the treatment radius:

| Radius | Treated | Controls | Base DiD | Trend-adjusted | Parallel-trends p |
|--------|---------|----------|----------|----------------|-------------------|
| 1.2 km | 3 | 187 | −13.60% | −9.57% | 0.019 |
| 2.0 km | 6 | 211 | −9.21% | −5.86% | 0.025 |
| 3.0 km | 14 | 396 | −5.84% | −1.18% | < 0.001 |

The decay itself is consistent with a cannibalisation story — a wider radius pulls in weakly-treated stations — and the sign is negative at all three radii. But with only three treated stations, statistical power is limited, and parallel trends fail at every radius.

The Sillim line (opened 2022-05-28) is carried as an auxiliary case and points the same way (−8.9%, trend-adjusted −3.6%), but identifies worse: it opened during the COVID recovery, its pre-trend is three times steeper (−0.354%/month, p < 0.001), and its transfer effect is not significant (p = 0.44). The Seohae line was dropped — only one station in this dataset is genuinely new, so there is no treatment intensity to measure.

**What can be said:** ridership at nearby existing stations bent downward relative to controls around the opening, the drop is larger the closer the station, and transfer interchange stations moved the other way. **What cannot be said:** that the opening *caused* −13.6%. The dashboard therefore shows both the base and trend-adjusted estimates side by side, with the parallel-trends rejection immediately beneath the numbers rather than in a footnote. The conclusion is specific to the Ui-Sinseol line.

## Stack

| Layer | Choice |
|-------|--------|
| Analysis pipeline | Python 3.11+ / pandas ≥ 2.2 / statsmodels ≥ 0.14 |
| Frontend | Next.js 16 (App Router) · React 19 · TypeScript strict · Tailwind CSS 4 |
| Map | react-leaflet 5, loaded with `ssr: false` |
| Charts | **None — no chart library.** All charts are hand-written inline SVG |
| Tests | pytest (pipeline) · Vitest + Testing Library (frontend) |
| Lint / types | ruff, mypy strict (Python) · ESLint, tsc strict (TypeScript) |

The absence of a chart library is deliberate. The design document fixes mark specifications — bar caps, series limits, axis rules, missing-data handling — that would otherwise have to be fought out against a library's defaults, and the project follows a minimum-dependency rule. Five chart primitives (`DowChart`, `Histogram`, `TrendChart`, `Sparkline`, `StatTile`) cover every visualisation in the app.

Colours are computed, not chosen by eye. Every palette value in `docs/DESIGN.md` came out of a palette validator run: a maximum of three categorical series, a five-step diverging ramp for map metrics, and separately selected dark-mode values rather than an automatic inversion. One value carries a documented contrast warning (light-mode aqua at 2.74:1) and is required to ship with direct end labels plus a table view. Charts never truncate the y-axis and never use dual axes.

## Architecture

The project is split in two stages, and the split is the reason everything else is shaped the way it is: **raw data is never sent to the browser, and the deploy never touches it.**

```
┌─ Stage 1: analysis (Python, run locally) ──────────────┐
│                                                        │
│  ../basic_data/*.csv  (50 files, 2.48M rows, read-only)│
│         │                                              │
│         ▼                                              │
│   load ─→ normalize ─→ aggregate ─→ join(coords)       │
│    R1,R5     R2,R4        R3            R6             │
│         │                                              │
│         ▼                                              │
│   ┌─ metrics ─┐  ┌─ did ─┐                             │
│   │ M1~M6     │  │ M7    │                             │
│   └─────┬─────┘  └───┬───┘                             │
│         └──────┬─────┘                                 │
│                ▼                                       │
│           export (schema validation)                   │
└────────────────┬───────────────────────────────────────┘
                 ▼
        public/data/*.json  ← the boundary artefact, committed to the repo
                 │
┌─ Stage 2: presentation (Next.js, Vercel) ┴─────────────┐
│   lib/data ─→ components ─→ app/(routes)               │
└────────────────────────────────────────────────────────┘
```

`public/data/*.json` is committed. The build does not run the pipeline, so it has no dependency on the raw CSVs, and frontend work is possible without ever running Python. The full pipeline takes about 4 seconds and produces 1,067 KB of JSON — 369 KB gzipped, against a 3 MB budget.

Inside the pipeline, dependencies flow one way only: `io/ → normalize.py → aggregate.py → metrics/·did/ → export.py → main.py`. On the frontend, `src/lib/data.ts` is the only module that touches JSON paths; components see types, not files.

Pages: `/` (functional map), `/weekday` (day-of-week shift), `/opening` (opening effects), `/station/[id]` (per-station detail, 459 statically generated), `/about` (data sources and limits). All are statically generated — 465 pages in total.

## Getting started

The raw CSVs are **not in this repository**. They live outside it at `../basic_data/` and are read-only. You only need them to re-run the pipeline; the dashboard runs off the committed JSON.

```bash
# Python pipeline
python3 -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements-dev.txt

python -m pipeline.main           # reads ../basic_data/, writes public/data/*.json
python -m pipeline.main --limit 5 # quick run over the first 5 source files
```

```bash
# Frontend
npm install
npm run dev                       # http://localhost:3000
```

Run `npm` and `pip` from the project root. (Installing into the wrong workspace directory has actually happened here — check `pwd` first.)

## Verification

Six commands. All six must pass before a milestone is declared complete.

```bash
ruff check .          # 1. lint
mypy pipeline/        # 2. type check
pytest tests/         # 3. tests

npm run lint          # 1. lint
npm test              # 2. tests
npm run build         # 3. build
```

Current counts: **145 Python tests**, **52 frontend tests**, **465 static pages** generated by the build.

The Python suite includes several tests that exist because the corresponding mistake was actually made during development: a regression test that transfer stations are summed across lines (skipping it produced fictitious jumps like 신촌 +1.31), an encoding test that pins the 10 CP949 files (they cannot be inferred from filenames), a two-way cross-validation of the hand-written holiday table against observed volume drops, a test that missing dates are not filled with zeros, a golden test that reproduces the headline figures above, and a DiD test that recovers a known effect from synthetic data.

## Data notes and limits

The source is daily station-level totals from transit card taps. That shape imposes hard limits, and the dashboard states them on `/about` rather than burying them.

- **No time-of-day data.** Only daily totals exist. Rush-hour analysis is impossible.
- **No origin–destination data.** Where a passenger went after tapping in is unknown.
- **No demographics.** No age, no gender.
- **Transfers inside a station are invisible.** Moving between lines within one station is not recorded as a tap.
- **Transit card counts only.** Cash and fare-exempt trips may be missing.
- **Metropolitan-area restriction.** The source is nominally Seoul data but includes South Chungcheong and Gangwon stations via the Janghang, Gyeongchun, Gyeongbu and Gyeongui lines. The analysis population is restricted to Seoul/Gyeonggi/Incheon; **17 stations are excluded** by an explicit list in code (a coordinate bounding box would also cut Gyeonggi stations such as 여주 and 문산). One further station, **초성리**, is excluded because it appears in none of the three coordinate files. Both lists are published in `meta.json` and in the UI.
- **B's effect size is about −1%.** The direction is consistent; the magnitude is small.
- **D generalises to nothing.** The conclusion is specific to the Ui-Sinseol line and cannot be extended to other openings.
- **Net inflow is a weak metric.** `(exits − entries) / (exits + entries)` sits within ±3% for most stations — round trips cancel within a day in daily totals. It is kept as a secondary indicator only, always displayed with a caveat.

## Repository layout

```
pipeline/            Python analysis pipeline
  io/                CSV loading, per-file encoding detection, coordinate join
  metrics/           day-of-week indices, station type, recovery, net inflow (M1–M6)
  did/               group selection, fixed-effects regression, event study (M7)
  normalize.py       station and line name normalisation
  calendar.py        2015–2026 holiday table
  region.py          metropolitan-area filter
  slug.py            ASCII slugs for station route parameters
  schema.py          output JSON schema validation
src/
  app/               Next.js routes — /, /weekday, /station/[id], /about
  components/        map, inline-SVG charts, panels, tables
  lib/               JSON loading, types, pure helpers (tests co-located)
tests/               pytest suite — Python only
public/data/         pipeline output JSON, committed
docs/                SPEC.md, PLAN.md, DESIGN.md, TASKS.md
```

Frontend tests live next to their sources as `src/**/*.test.ts(x)` so that `tests/` stays exclusively pytest's. All filenames inside the repository are ASCII — macOS (NFD) and Linux (NFC) normalise Korean filenames differently, which has broken a Vercel build in this workspace before. The original Korean-named CSVs stay outside the repo.

## Data source and credits

- Ridership data: **서울열린데이터광장 (Seoul Open Data Plaza)** — subway daily entries and exits by station, transit-card based. Period 2015-01-01 to 2026-06-30.
- Map tiles: **© OpenStreetMap contributors, © CARTO** (Positron / Dark Matter basemaps).
