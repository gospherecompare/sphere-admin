import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaArrowDown,
  FaArrowUp,
  FaBullseye,
  FaChevronLeft,
  FaChevronRight,
  FaDownload,
  FaExclamationCircle,
  FaMousePointer,
  FaSearch,
  FaSpinner,
  FaSyncAlt,
  FaThLarge,
} from "react-icons/fa";
import { buildUrl, getAuthToken } from "../../api";
import AdminWorkspaceTabs from "../Ui/AdminWorkspaceTabs";
import CommonTable from "../Ui/CommonTable";
import "./FeatureClicksReport.css";

const RANGE_OPTIONS = [
  { value: 7, label: "Last 7 days" },
  { value: 14, label: "Last 14 days" },
  { value: 30, label: "Last 30 days" },
];
const FEATURE_PAGE_SIZE = 5;

const DEVICE_OPTIONS = [
  { value: "all", label: "All device types" },
  { value: "smartphone", label: "Smartphone" },
  { value: "laptop", label: "Laptop" },
  { value: "tv", label: "TV" },
  { value: "home-appliance", label: "Home Appliance" },
  { value: "networking", label: "Networking" },
];

const CATEGORY_BREAKDOWN_COLORS = {
  Performance: "#6D35FF",
  Display: "#5B83F6",
  Connectivity: "#10B981",
  Battery: "#FF9A2D",
  Camera: "#F15167",
  "Smart Features": "#7C3AED",
  Security: "#0EA5E9",
  Audio: "#F97316",
  Design: "#8B5CF6",
  Other: "#94A3B8",
};

const EMPTY_REPORT = {
  filters: {
    days: 30,
    device_type: "all",
    range_start: "",
    range_end: "",
  },
  summary: {
    total_clicks: 0,
    total_clicks_change_pct: 0,
    avg_daily_clicks: 0,
    avg_daily_clicks_change_pct: 0,
    avg_clicks_per_feature: 0,
    avg_clicks_per_feature_change_pct: 0,
    features_clicked: 0,
    features_clicked_change_pct: 0,
    top_category_label: "None",
    top_category_share_pct: 0,
    top_category_share_change_pct: 0,
    active_days: 0,
    active_days_change_pct: 0,
  },
  series: [],
  top_features: [],
  device_breakdown: [],
  category_breakdown: [],
};

const toNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const formatCount = (value) => toNumber(value, 0).toLocaleString();

const formatMetric = (value, digits = 1) => {
  const parsed = toNumber(value, 0);
  return parsed.toLocaleString(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
};

const formatPercent = (value, digits = 1) => `${formatMetric(value, digits)}%`;

const formatCompactCount = (value) =>
  new Intl.NumberFormat(undefined, {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(toNumber(value, 0));

const formatDateLabel = (value, options) => {
  if (!value) return "";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, options).format(date);
};

const formatDateRangeLabel = (start, end) => {
  const startLabel = formatDateLabel(start, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const endLabel = formatDateLabel(end, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  if (startLabel && endLabel) return `${startLabel} - ${endLabel}`;
  return "Selected range";
};

const formatScopeLabel = (labels = []) => {
  if (!Array.isArray(labels) || !labels.length) return "Unknown";
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return labels.join(" + ");
  return `${labels.length} device types`;
};

const getBreakdownColor = (label, index) =>
  CATEGORY_BREAKDOWN_COLORS[label] ||
  ["#6D35FF", "#5B83F6", "#10B981", "#FF9A2D", "#F15167", "#8B5CF6"][index % 6];

const getNiceChartMax = (value) => {
  const parsed = toNumber(value, 0);
  if (parsed <= 0) return 10;
  const magnitude = 10 ** Math.floor(Math.log10(parsed));
  const residual = parsed / magnitude;
  let niceBase = 10;
  if (residual <= 1) niceBase = 1;
  else if (residual <= 2) niceBase = 2;
  else if (residual <= 5) niceBase = 5;
  return Math.max(10, niceBase * magnitude);
};

const chartPoints = (values, width, height, padding, maxValue) => {
  const usableWidth = width - padding.left - padding.right;
  const usableHeight = height - padding.top - padding.bottom;

  return values.map((value, index) => {
    const x =
      padding.left +
      (values.length === 1
        ? usableWidth / 2
        : (usableWidth / Math.max(values.length - 1, 1)) * index);
    const normalized = maxValue > 0 ? value / maxValue : 0;
    const y = height - padding.bottom - normalized * usableHeight;
    return { x, y };
  });
};

const linePath = (points) =>
  points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(" ");

const areaPath = (points, height, padding) => {
  if (!points.length) return "";
  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];
  const baseline = height - padding.bottom;
  return `${linePath(points)} L ${lastPoint.x.toFixed(2)} ${baseline.toFixed(2)} L ${firstPoint.x.toFixed(2)} ${baseline.toFixed(2)} Z`;
};

const tickY = (tick, chartHeight, padding, maxValue) => {
  const usableHeight = chartHeight - padding.top - padding.bottom;
  const normalized = maxValue > 0 ? tick / maxValue : 0;
  return chartHeight - padding.bottom - normalized * usableHeight;
};

const buildCsvContent = (report) => {
  const header = [
    "rank",
    "feature",
    "category",
    "devices",
    "clicks",
    "share_percent",
    "change_percent",
    "last_clicked_at",
  ];
  const rows = (report?.top_features || []).map((row) => [
    row.rank,
    row.feature_label,
    row.category,
    (row.device_labels || []).join(" | "),
    row.clicks,
    row.share_pct,
    row.change_pct,
    row.last_clicked_at || "",
  ]);

  return [header, ...rows]
    .map((columns) =>
      columns
        .map((value) => {
          const text = String(value ?? "");
          return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        })
        .join(","),
    )
    .join("\n");
};

const SummaryCard = ({ icon: Icon, label, value, deltaValue, deltaLabel }) => {
  const numericDelta = toNumber(deltaValue, 0);
  const isPositive = numericDelta >= 0;
  const ArrowIcon = isPositive ? FaArrowUp : FaArrowDown;

  return (
    <article className="feature-click-report__metric admin-surface-card">
      <span className="feature-click-report__metric-icon">
        {React.createElement(Icon, { "aria-hidden": true })}
      </span>
      <div className="feature-click-report__metric-copy">
        <span className="feature-click-report__metric-label">{label}</span>
        <strong>{value}</strong>
        <span className={`feature-click-report__metric-change${isPositive ? " is-positive" : " is-negative"}`}>
          <ArrowIcon aria-hidden="true" />
          {formatPercent(Math.abs(numericDelta), 1)}
          <span>{deltaLabel}</span>
        </span>
      </div>
    </article>
  );
};

const FeatureClicksReport = () => {
  const [days, setDays] = useState(30);
  const [deviceType, setDeviceType] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [page, setPage] = useState(1);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadReport = useCallback(
    async ({ signal, manual = false } = {}) => {
      if (manual) setRefreshing(true);
      else setLoading(true);
      setError("");

      try {
        const token = getAuthToken();
        if (!token) {
          throw new Error("Please sign in again to load feature analytics.");
        }

        const params = new URLSearchParams({
          days: String(days),
          deviceType,
        });

        const response = await fetch(buildUrl(`/api/reports/feature-clicks?${params.toString()}`), {
          signal,
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        let payload = null;
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }

        if (!response.ok) {
          throw new Error(payload?.message || "Failed to load feature clicks report.");
        }

        setReport({
          ...EMPTY_REPORT,
          ...payload,
          filters: {
            ...EMPTY_REPORT.filters,
            ...(payload?.filters || {}),
          },
          summary: {
            ...EMPTY_REPORT.summary,
            ...(payload?.summary || {}),
          },
          series: Array.isArray(payload?.series) ? payload.series : [],
          top_features: Array.isArray(payload?.top_features) ? payload.top_features : [],
          device_breakdown: Array.isArray(payload?.device_breakdown) ? payload.device_breakdown : [],
          category_breakdown: Array.isArray(payload?.category_breakdown) ? payload.category_breakdown : [],
        });
      } catch (err) {
        if (err?.name === "AbortError") return;
        setError(err?.message || "Failed to load feature clicks report.");
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [days, deviceType],
  );

  useEffect(() => {
    const controller = new AbortController();
    loadReport({ signal: controller.signal });
    return () => controller.abort();
  }, [loadReport]);

  const data = useMemo(
    () =>
      report || {
        ...EMPTY_REPORT,
        filters: {
          ...EMPTY_REPORT.filters,
          days,
          device_type: deviceType,
        },
      },
    [days, deviceType, report],
  );

  const chartWidth = 780;
  const chartHeight = 280;
  const chartPadding = useMemo(() => ({ top: 18, right: 22, bottom: 36, left: 22 }), []);

  const rangeLabel = useMemo(
    () => formatDateRangeLabel(data.filters.range_start, data.filters.range_end),
    [data.filters.range_end, data.filters.range_start],
  );

  const selectedDeviceLabel = useMemo(
    () => DEVICE_OPTIONS.find((item) => item.value === deviceType)?.label || "All device types",
    [deviceType],
  );

  const summaryCards = useMemo(
    () => [
      {
        label: "Total Clicks",
        value: formatCount(data.summary.total_clicks),
        deltaValue: data.summary.total_clicks_change_pct,
        deltaLabel: "vs previous window",
        icon: FaMousePointer,
      },
      {
        label: "Features Clicked",
        value: formatCount(data.summary.features_clicked),
        deltaValue: data.summary.features_clicked_change_pct,
        deltaLabel: "vs previous window",
        icon: FaThLarge,
      },
      {
        label: "Avg. Clicks per Feature",
        value: formatMetric(data.summary.avg_clicks_per_feature, 1),
        deltaValue: data.summary.avg_clicks_per_feature_change_pct,
        deltaLabel: "vs previous window",
        icon: FaBullseye,
      },
    ],
    [data.summary],
  );

  const series = useMemo(
    () =>
      (data.series || []).map((item) => ({
        ...item,
        clicks: toNumber(item.clicks, 0),
        label: formatDateLabel(item.date, { month: "short", day: "numeric" }),
      })),
    [data.series],
  );

  const hasSeriesData = series.some((item) => item.clicks > 0);
  const chartMax = useMemo(
    () => getNiceChartMax(Math.max(...series.map((item) => item.clicks), 0)),
    [series],
  );
  const yAxisTicks = useMemo(
    () => [chartMax, chartMax * 0.75, chartMax * 0.5, chartMax * 0.25, 0].map((value) => Math.round(value)),
    [chartMax],
  );
  const points = useMemo(
    () =>
      chartPoints(
        series.map((item) => item.clicks),
        chartWidth,
        chartHeight,
        chartPadding,
        chartMax,
      ),
    [chartMax, chartPadding, series],
  );
  const categoryBreakdown = useMemo(
    () =>
      (data.category_breakdown || []).map((item, index) => ({
        ...item,
        color: getBreakdownColor(item.label, index),
      })),
    [data.category_breakdown],
  );
  const visibleCategories = useMemo(
    () => categoryBreakdown.filter((item) => toNumber(item.clicks, 0) > 0),
    [categoryBreakdown],
  );

  const topFeatures = useMemo(
    () =>
      (data.top_features || []).map((row) => ({
        ...row,
        device_labels: Array.isArray(row.device_labels) ? row.device_labels : [],
      })),
    [data.top_features],
  );
  const filteredFeatures = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return topFeatures.filter((row) => {
      const matchesCategory =
        selectedCategory === "all" || row.category === selectedCategory;
      const matchesQuery =
        !normalizedQuery ||
        `${row.feature_label} ${row.category} ${row.feature_id}`
          .toLowerCase()
          .includes(normalizedQuery);
      return matchesCategory && matchesQuery;
    });
  }, [query, selectedCategory, topFeatures]);
  const pageCount = Math.max(
    1,
    Math.ceil(filteredFeatures.length / FEATURE_PAGE_SIZE),
  );
  const totalCategoryClicks = visibleCategories.reduce(
    (total, item) => total + toNumber(item.clicks, 0),
    0,
  );
  const safePage = Math.min(page, pageCount);
  const visibleFeatures = filteredFeatures.slice(
    (safePage - 1) * FEATURE_PAGE_SIZE,
    safePage * FEATURE_PAGE_SIZE,
  );
  const reportRangeLabel =
    rangeLabel === "Selected range" ? `Last ${days} days` : rangeLabel;

  const isEmpty = !loading && !error && toNumber(data.summary.total_clicks, 0) <= 0;

  const handleExport = useCallback(() => {
    if (!topFeatures.length || typeof window === "undefined") return;
    const csv = buildCsvContent(data);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `feature-clicks-${deviceType}-${days}d.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  }, [data, days, deviceType, topFeatures.length]);

  return (
    <div className="admin-reference-screen feature-click-report">
      <header className="admin-reference-heading">
        <div>
          <h1>Feature click analytics</h1>
          <p>Measure engagement with product features and key catalogue actions.</p>
        </div>
        <div className="admin-reference-heading-actions feature-click-report__actions">
          <button
            type="button"
            className="admin-action-button"
            onClick={() => loadReport({ manual: true })}
            disabled={loading || refreshing}
          >
            {refreshing ? <FaSpinner aria-hidden="true" /> : <FaSyncAlt aria-hidden="true" />}
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
          <button
            type="button"
            className="admin-action-button is-primary"
            onClick={handleExport}
            disabled={!topFeatures.length}
          >
            <FaDownload aria-hidden="true" />
            Export report
          </button>
        </div>
      </header>

      <AdminWorkspaceTabs group="reports" />

      {error ? (
        <div className="admin-reference-error" role="alert">
          <FaExclamationCircle aria-hidden="true" />
          <span>Unable to load feature-click analytics: {error}</span>
        </div>
      ) : null}

      <section className="feature-click-report__metrics" aria-label="Feature click summary">
        {summaryCards.map((card) => (
          <SummaryCard key={card.label} {...card} />
        ))}
      </section>

      <section className="feature-click-report__visuals">
        <article className="admin-surface-card feature-click-report__panel feature-click-report__chart-panel">
          <header className="feature-click-report__panel-heading">
            <div>
              <h2>Feature clicks over time</h2>
              <p>Daily clicks for {selectedDeviceLabel.toLowerCase()}</p>
            </div>
            <span className="feature-click-report__range-label">{reportRangeLabel}</span>
          </header>
          {loading ? (
            <div className="feature-click-report__empty">
              <FaSpinner aria-hidden="true" />
              Loading feature click data...
            </div>
          ) : !hasSeriesData ? (
            <div className="feature-click-report__empty">
              {isEmpty
                ? "No feature click activity has been recorded for this range."
                : "Chart data is not available for this selection."}
            </div>
          ) : (
            <div className="feature-click-report__chart">
              <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                role="img"
                aria-label={`Feature clicks over time, ${reportRangeLabel}`}
              >
                {yAxisTicks.map((tick) => {
                  const y = tickY(tick, chartHeight, chartPadding, chartMax);
                  return (
                    <g key={`tick-${tick}-${y}`}>
                      <text x="0" y={y + 4} className="feature-click-report__axis-label">
                        {formatCompactCount(tick)}
                      </text>
                      <line
                        x1={chartPadding.left}
                        y1={y}
                        x2={chartWidth - chartPadding.right}
                        y2={y}
                        className="feature-click-report__grid-line"
                      />
                    </g>
                  );
                })}
                <path
                  d={areaPath(points, chartHeight, chartPadding)}
                  className="feature-click-report__area"
                />
                <path d={linePath(points)} className="feature-click-report__line" />
                {points.map((point, index) => (
                  <circle
                    key={series[index]?.date || index}
                    cx={point.x}
                    cy={point.y}
                    r="4"
                    className="feature-click-report__point"
                  />
                ))}
                {series.map((item, index) => (
                  <text
                    key={`label-${item.date}`}
                    x={points[index]?.x || 0}
                    y={chartHeight - 8}
                    textAnchor="middle"
                    className="feature-click-report__axis-label"
                  >
                    {item.label}
                  </text>
                ))}
                <defs>
                  <linearGradient id="feature-clicks-area" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3478f6" stopOpacity=".24" />
                    <stop offset="100%" stopColor="#3478f6" stopOpacity="0" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
          )}
        </article>

        <article className="admin-surface-card feature-click-report__panel">
          <header className="feature-click-report__panel-heading">
            <div>
              <h2>Top clicked categories</h2>
              <p>Share of feature clicks by category</p>
            </div>
            <span className="feature-click-report__badge">By category</span>
          </header>
          {loading ? (
            <div className="feature-click-report__empty">Loading category activity...</div>
          ) : !visibleCategories.length ? (
            <div className="feature-click-report__empty">
              Category activity will appear when feature clicks are recorded.
            </div>
          ) : (
            <div className="feature-click-report__category-list">
              {visibleCategories.slice(0, 6).map((item) => {
                const share =
                  totalCategoryClicks > 0
                    ? (toNumber(item.clicks, 0) / totalCategoryClicks) * 100
                    : 0;
                return (
                  <div className="feature-click-report__category-row" key={item.label}>
                    <span className="feature-click-report__category-label">{item.label}</span>
                    <span className="feature-click-report__category-track">
                      <span
                        style={{
                          width: `${share}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </span>
                    <strong>{formatCount(item.clicks)}</strong>
                  </div>
                );
              })}
            </div>
          )}
        </article>
      </section>

      <section className="feature-click-report__table-section" aria-label="Feature click rankings">
        <div className="admin-reference-toolbar feature-click-report__toolbar">
          <label className="admin-reference-search feature-click-report__search">
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Search report data..."
              aria-label="Search feature click rankings"
            />
          </label>
          <label>
            <span className="sr-only">Date range</span>
            <select
              value={days}
              onChange={(event) => {
                setDays(Number(event.target.value));
                setPage(1);
              }}
            >
              {RANGE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Device type</span>
            <select
              value={deviceType}
              onChange={(event) => {
                setDeviceType(event.target.value);
                setPage(1);
              }}
            >
              {DEVICE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Category</span>
            <select
              value={selectedCategory}
              onChange={(event) => {
                setSelectedCategory(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All categories</option>
              {visibleCategories.map((item) => (
                <option key={item.label} value={item.label}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="admin-reference-table-card feature-click-report__table-card">
          <div className="admin-reference-table-scroll">
            <CommonTable className="hooks-table-compact">
              <thead>
                <tr>
                  <th>Feature</th>
                  <th>Category</th>
                  <th>Devices</th>
                  <th>Clicks</th>
                  <th>Share</th>
                  <th>Trend</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="6">
                      <span className="hooks-table-empty">
                        <FaSpinner aria-hidden="true" />
                        Loading feature rankings...
                      </span>
                    </td>
                  </tr>
                ) : visibleFeatures.length ? (
                  visibleFeatures.map((row) => {
                    const isPositive = toNumber(row.change_pct, 0) >= 0;
                    return (
                      <tr key={`${row.feature_id}-${row.rank}`}>
                        <td>
                          <span className="hooks-table-feature-name">
                            {row.feature_label}
                          </span>
                          <span
                            className="hooks-table-mobile-meta"
                            title={`${row.category || "Uncategorized"} · ${formatScopeLabel(row.device_labels)}`}
                          >
                            {row.category || "Uncategorized"} · {formatScopeLabel(row.device_labels)}
                          </span>
                        </td>
                        <td>{row.category}</td>
                        <td>{formatScopeLabel(row.device_labels)}</td>
                        <td>
                          {formatCount(row.clicks)}
                          <span className="hooks-table-mobile-share">
                            {formatPercent(row.share_pct)} share
                          </span>
                        </td>
                        <td>{formatPercent(row.share_pct)}</td>
                        <td>
                          <span
                            className={`hooks-table-trend${isPositive ? " is-positive" : " is-negative"}`}
                          >
                            {isPositive ? (
                              <FaArrowUp aria-hidden="true" />
                            ) : (
                              <FaArrowDown aria-hidden="true" />
                            )}
                            {formatPercent(Math.abs(toNumber(row.change_pct, 0)))}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="6">
                      {error
                        ? "Feature click rankings could not be loaded."
                        : "No features match the selected filters."}
                    </td>
                  </tr>
                )}
              </tbody>
            </CommonTable>
          </div>
          <footer className="admin-reference-pagination feature-click-report__pagination">
            <span>
              Showing{" "}
              {filteredFeatures.length ? (safePage - 1) * FEATURE_PAGE_SIZE + 1 : 0}-
              {Math.min(safePage * FEATURE_PAGE_SIZE, filteredFeatures.length)} of{" "}
              {filteredFeatures.length} records
            </span>
            <div className="feature-click-report__pagination-controls">
              <button
                type="button"
                aria-label="Previous page"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={safePage <= 1}
              >
                <FaChevronLeft aria-hidden="true" />
              </button>
              <span>
                Page {safePage} of {pageCount}
              </span>
              <button
                type="button"
                aria-label="Next page"
                onClick={() =>
                  setPage((current) => Math.min(pageCount, current + 1))
                }
                disabled={safePage >= pageCount}
              >
                <FaChevronRight aria-hidden="true" />
              </button>
            </div>
          </footer>
        </div>
      </section>
    </div>
  );
};

export default FeatureClicksReport;
