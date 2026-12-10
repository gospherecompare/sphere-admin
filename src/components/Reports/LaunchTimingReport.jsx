import CommonTable from "../Ui/CommonTable";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import CountUp from "react-countup";
import {
  FaCalendarAlt,
  FaChartArea,
  FaChartBar,
  FaChartLine,
  FaCheckCircle,
  FaClock,
  FaDownload,
  FaExclamationCircle,
  FaFilter,
  FaIndustry,
  FaLaptop,
  FaLayerGroup,
  FaMobileAlt,
  FaSignal,
  FaSpinner,
  FaSyncAlt,
  FaTags,
  FaThLarge,
  FaTimes,
  FaTv,
} from "react-icons/fa";
import { buildUrl, getAuthToken } from "../../api";
import AdminWorkspaceTabs from "../Ui/AdminWorkspaceTabs";
import {
  DATE_RANGE_OPTIONS,
  GROUP_OPTIONS,
  PRODUCT_TYPE_OPTIONS,
  buildBrandCompareRows,
  buildBrandRanking,
  buildCategoryRanking,
  buildDataQualitySummary,
  buildDateRangeFromPreset,
  buildGapHistogram,
  buildLaunchSeries,
  buildPredictionModel,
  buildSummaryStats,
  buildTypeBreakdown,
  formatGapLabel,
  formatShortDate,
  getGapTone,
  parseDateOnlyAsUtc,
  sortDevicesByLaunchDateDesc,
} from "./launchTimingUtils";
import "./LaunchTimingReport.css";

const PRODUCT_META = {
  all: {
    icon: FaLayerGroup,
    accent: "text-blue-700",
    badge: "bg-blue-600 text-white border-blue-600",
    inactiveBadge: "bg-white text-blue-700 border-blue-200",
  },
  smartphone: {
    icon: FaMobileAlt,
    accent: "text-blue-600",
    badge: "bg-blue-600 text-white border-blue-600",
    inactiveBadge: "bg-white text-blue-700 border-blue-200",
  },
  laptop: {
    icon: FaLaptop,
    accent: "text-indigo-600",
    badge: "bg-indigo-600 text-white border-indigo-600",
    inactiveBadge: "bg-white text-indigo-700 border-indigo-200",
  },
  tv: {
    icon: FaTv,
    accent: "text-emerald-600",
    badge: "bg-emerald-600 text-white border-emerald-600",
    inactiveBadge: "bg-white text-emerald-700 border-emerald-200",
  },
};

const TIMELINE_VIEW_OPTIONS = [
  { value: "bars", label: "Bars", icon: FaChartBar },
  { value: "line", label: "Line", icon: FaChartLine },
  { value: "area", label: "Area", icon: FaChartArea },
];

const BREAKDOWN_DIMENSION_OPTIONS = [
  { value: "brand", label: "Brand", icon: FaIndustry },
  { value: "category", label: "Category", icon: FaTags },
  { value: "type", label: "Device type", icon: FaLayerGroup },
];

const BREAKDOWN_VIEW_OPTIONS = [
  { value: "bars", label: "Bars", icon: FaChartBar },
  { value: "cards", label: "Cards", icon: FaThLarge },
  { value: "share", label: "Share", icon: FaSignal },
];

const COMPARE_LIMIT = 4;

const BREAKDOWN_GRADIENTS = [
  "bg-gradient-to-r from-blue-500 to-blue-400",
  "bg-gradient-to-r from-indigo-500 to-violet-500",
  "bg-gradient-to-r from-emerald-500 to-purple-400",
  "bg-gradient-to-r from-amber-500 to-orange-400",
  "bg-gradient-to-r from-rose-500 to-pink-400",
  "bg-gradient-to-r from-blue-500 to-blue-400",
  "bg-gradient-to-r from-fuchsia-500 to-purple-400",
  "bg-gradient-to-r from-lime-500 to-green-400",
];

const BREAKDOWN_SOLID = [
  "bg-blue-500",
  "bg-indigo-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-blue-500",
  "bg-fuchsia-500",
  "bg-lime-500",
];

const REPORT_SURFACE_CLASS =
  "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm";
const REPORT_SURFACE_HEADER_CLASS =
  "border-b border-slate-200 bg-[linear-gradient(180deg,#fcfcff_0%,#f8f6ff_100%)] px-4 py-4 sm:px-6";
const REPORT_INPUT_CLASS =
  "w-full rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 outline-none transition focus:border-violet-300 focus:ring-2 focus:ring-violet-100";
const REPORT_PILL_BADGE_CLASS =
  "inline-flex items-center rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700";

const formatMetricValue = (value, fallback = "N/A") => {
  if (value === null || value === undefined) return fallback;
  if (!Number.isFinite(Number(value))) return fallback;
  const numeric = Number(value);
  return Number.isInteger(numeric)
    ? numeric.toLocaleString()
    : numeric.toFixed(1);
};

const buildTimelinePoints = (series, maxValue, width, height) => {
  const paddingX = 36;
  const paddingTop = 26;
  const paddingBottom = 28;
  const usableHeight = height - paddingTop - paddingBottom;
  const baselineY = height - paddingBottom;

  return series.map((item, index) => {
    const step =
      series.length > 1 ? (width - paddingX * 2) / (series.length - 1) : 0;
    const x = series.length === 1 ? width / 2 : paddingX + index * step;
    const y = baselineY - (item.count / maxValue) * usableHeight;

    return {
      ...item,
      x,
      y,
      baselineY,
    };
  });
};

const formatDateRangeLabel = (preset, start, end) => {
  const option = DATE_RANGE_OPTIONS.find((item) => item.value === preset);
  if (preset !== "custom") return option?.label || "All time";
  if (start && end) return `${start} to ${end}`;
  if (start) return `From ${start}`;
  if (end) return `Until ${end}`;
  return "Custom range";
};

const isWithinLaunchRange = (launchDateValue, startValue, endValue) => {
  if (!startValue && !endValue) return true;

  const launchDate = parseDateOnlyAsUtc(launchDateValue);
  if (!launchDate) return false;

  const startDate = startValue ? parseDateOnlyAsUtc(startValue) : null;
  const endDate = endValue ? parseDateOnlyAsUtc(endValue) : null;

  if (startDate && launchDate.getTime() < startDate.getTime()) return false;
  if (endDate && launchDate.getTime() > endDate.getTime()) return false;
  return true;
};

const getIssueTone = (issue) => {
  const text = String(issue || "").toLowerCase();
  if (text.includes("negative") || text.includes("before launch")) {
    return "bg-rose-50 text-rose-700 border-rose-200";
  }
  if (text.includes("missing")) {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }
  if (text.includes("gap")) {
    return "bg-indigo-50 text-indigo-700 border-indigo-200";
  }
  return "bg-slate-100 text-slate-700 border-slate-200";
};

const toCsvCell = (value) => {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
};

const buildCsvContent = (rows = []) => {
  const header = [
    "product_id",
    "product_type",
    "brand_name",
    "category",
    "product_name",
    "launch_date",
    "sale_start_date",
    "sale_gap_days",
    "quality_flags",
  ];

  const lines = [header.join(",")];
  for (const row of rows) {
    const qualityFlags = [];
    if (!row?.launch_date) qualityFlags.push("Missing launch date");
    if (!row?.sale_start_date) qualityFlags.push("Missing sale date");
    if (Number(row?.sale_gap_days) < 0) qualityFlags.push("Sale before launch");
    if (Number(row?.sale_gap_days) >= 120) qualityFlags.push("120+ day gap");

    lines.push(
      [
        row?.product_id,
        row?.product_type,
        row?.brand_name,
        row?.category,
        row?.product_name,
        row?.launch_date,
        row?.sale_start_date,
        row?.sale_gap_days,
        qualityFlags.join(" | "),
      ]
        .map(toCsvCell)
        .join(","),
    );
  }

  return lines.join("\n");
};

const downloadCsv = (csv, filename) => {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.URL.revokeObjectURL(url);
};

const SelectionGroup = ({
  options,
  value,
  onChange,
  activeClass = "border-violet-500 bg-violet-50 text-violet-700",
  inactiveClass = "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50",
}) => (
  <div className="launch-timing-report__selection-group">
    {options.map((option) => {
      const Icon = option.icon;
      const isActive = option.value === value;

      return (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}

        >
          {Icon ? <Icon  /> : null}
          {option.label}
        </button>
      );
    })}
  </div>
);

const StatCard = ({
  icon: Icon,
  label,
  value,
  helper,
  tone = "slate",
  suffix = "",
}) => {
  const toneClasses =
    tone === "sky"
      ? "bg-blue-50 border-blue-200 text-blue-700"
      : tone === "emerald"
        ? "bg-emerald-50 border-emerald-200 text-emerald-700"
        : tone === "indigo"
          ? "bg-indigo-50 border-indigo-200 text-indigo-700"
          : tone === "amber"
            ? "bg-amber-50 border-amber-200 text-amber-700"
            : tone === "rose"
              ? "bg-rose-50 border-rose-200 text-rose-700"
              : tone === "cyan"
                ? "bg-blue-50 border-blue-200 text-blue-700"
                : "bg-slate-50 border-slate-200 text-slate-700";

  const numericValue = Number(value);
  const canAnimate = Number.isFinite(numericValue);

  return (
    <div >
      <div >
        <div

        >
          <Icon  />
        </div>

        <div >
          <p >{label}</p>
          <p >
            {canAnimate ? (
              <CountUp
                end={numericValue}
                duration={1}
                decimals={Number.isInteger(numericValue) ? 0 : 1}
              />
            ) : (
              value
            )}
            {canAnimate && suffix ? (
              <span >{suffix}</span>
            ) : null}
          </p>
          <p >{helper}</p>
        </div>
      </div>
    </div>
  );
};

const TimelineChart = ({ series, maxValue, view }) => {
  if (!series.length) {
    return (
      <div >
        <p >
          No launch dates found for this filter
        </p>
        <p >
          Adjust the date range or add launch dates to unlock the timeline view.
        </p>
      </div>
    );
  }

  if (view === "bars") {
    return (
      <div >
        <div


        >
          {series.map((item) => (
            <div
              key={item.key}

            >
              <div >
                <div


                />
              </div>

              <div >
                <p >{item.shortLabel}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const width = Math.max(series.length * 92, 700);
  const height = 280;
  const points = buildTimelinePoints(series, maxValue, width, height);
  const baselineY = points[0]?.baselineY || height - 28;
  const linePath = points
    .map((point, index) =>
      `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`,
    )
    .join(" ");
  const areaPath = points.length
    ? [
        `M ${points[0].x.toFixed(2)} ${baselineY.toFixed(2)}`,
        ...points.map(
          (point) => `L ${point.x.toFixed(2)} ${point.y.toFixed(2)}`,
        ),
        `L ${points[points.length - 1].x.toFixed(2)} ${baselineY.toFixed(2)}`,
        "Z",
      ].join(" ")
    : "";

  return (
    <div >
      <div >
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}

          role="img"
          aria-label="Launch timing chart"
        >
          <defs>
            <linearGradient id="launch-timing-area-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
            const y = baselineY - tick * (baselineY - 26);
            return (
              <line
                key={tick}
                x1="24"
                y1={y}
                x2={width - 24}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray="4 4"
              />
            );
          })}

          {view === "area" ? (
            <path d={areaPath} fill="url(#launch-timing-area-fill)" />
          ) : null}

          <path
            d={linePath}
            fill="none"
            stroke={view === "area" ? "#6d28d9" : "#7c3aed"}
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {points.map((point) => (
            <g key={point.key}>
              <circle
                cx={point.x}
                cy={point.y}
                r="5"
                fill="#ffffff"
                stroke={view === "area" ? "#6d28d9" : "#7c3aed"}
                strokeWidth="3"
              />
              <text
                x={point.x}
                y={point.y - 12}
                textAnchor="middle"

              >
                {point.count}
              </text>
            </g>
          ))}
        </svg>

        <div


        >
          {series.map((item) => (
            <div key={item.key} >
              <p >{item.count}</p>
              <p >{item.shortLabel}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const LaunchTimingReport = () => {
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [deviceType, setDeviceType] = useState("all");
  const [brandFilter, setBrandFilter] = useState("all");
  const [groupBy, setGroupBy] = useState("month");
  const [timelineView, setTimelineView] = useState("bars");
  const [breakdownDimension, setBreakdownDimension] = useState("brand");
  const [breakdownView, setBreakdownView] = useState("bars");
  const [datePreset, setDatePreset] = useState("all");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [compareBrands, setCompareBrands] = useState([]);

  const showToast = useCallback((title, message, type = "success") => {
    const id = Date.now() + Math.random();
    const nextToast = { id, title, message, type };

    setToasts((previous) => [...previous, nextToast]);

    window.setTimeout(() => {
      setToasts((previous) => previous.filter((toast) => toast.id !== id));
    }, 5000);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);

  const fetchReportData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const token = getAuthToken();
      const response = await fetch(buildUrl("/api/reports/launch-timing"), {
        method: "GET",
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      const rows = Array.isArray(data?.devices) ? data.devices : [];

      setDevices(rows);
      showToast("Success", "Launch timing report loaded successfully", "success");
    } catch (err) {
      console.error("Failed to load launch timing report:", err);
      setError(err?.message || "Failed to load launch timing report");
      showToast("Error", "Unable to load launch timing report", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchReportData();
  }, [fetchReportData]);

  const deviceScopedDevices = useMemo(() => {
    if (deviceType === "all") return devices;
    return devices.filter((device) => device?.product_type === deviceType);
  }, [deviceType, devices]);

  const resolvedDateRange = useMemo(() => {
    if (datePreset === "custom") {
      return {
        start: customStartDate,
        end: customEndDate,
      };
    }

    return buildDateRangeFromPreset(datePreset);
  }, [customEndDate, customStartDate, datePreset]);

  const dateScopedDevices = useMemo(
    () =>
      deviceScopedDevices.filter((device) =>
        isWithinLaunchRange(
          device?.launch_date,
          resolvedDateRange.start,
          resolvedDateRange.end,
        ),
      ),
    [deviceScopedDevices, resolvedDateRange.end, resolvedDateRange.start],
  );

  const brandOptions = useMemo(() => {
    const uniqueBrands = Array.from(
      new Set(
        deviceScopedDevices.map(
          (device) => String(device?.brand_name || "Unknown").trim() || "Unknown",
        ),
      ),
    ).sort((left, right) => left.localeCompare(right));

    return uniqueBrands.map((brand) => ({
      value: brand,
      label: brand,
    }));
  }, [deviceScopedDevices]);

  useEffect(() => {
    if (
      brandFilter !== "all" &&
      !brandOptions.some((option) => option.value === brandFilter)
    ) {
      setBrandFilter("all");
    }
  }, [brandFilter, brandOptions]);

  const filteredDevices = useMemo(() => {
    if (brandFilter === "all") return dateScopedDevices;
    return dateScopedDevices.filter(
      (device) =>
        (String(device?.brand_name || "Unknown").trim() || "Unknown") ===
        brandFilter,
    );
  }, [brandFilter, dateScopedDevices]);

  const qualityScopeDevices = useMemo(() => {
    if (brandFilter === "all") return deviceScopedDevices;
    return deviceScopedDevices.filter(
      (device) =>
        (String(device?.brand_name || "Unknown").trim() || "Unknown") ===
        brandFilter,
    );
  }, [brandFilter, deviceScopedDevices]);

  const compareBrandOptions = useMemo(
    () =>
      Array.from(
        new Set(
          dateScopedDevices.map(
            (device) =>
              String(device?.brand_name || "Unknown").trim() || "Unknown",
          ),
        ),
      ).sort((left, right) => left.localeCompare(right)),
    [dateScopedDevices],
  );

  const dateScopedBrandRanking = useMemo(
    () => buildBrandRanking(dateScopedDevices, 8),
    [dateScopedDevices],
  );

  useEffect(() => {
    const available = new Set(compareBrandOptions);

    setCompareBrands((previous) => {
      const sanitized = previous.filter((brand) => available.has(brand)).slice(0, COMPARE_LIMIT);
      if (sanitized.length) return sanitized;

      return dateScopedBrandRanking
        .slice(0, Math.min(COMPARE_LIMIT, 4))
        .map((row) => row.label);
    });
  }, [compareBrandOptions, dateScopedBrandRanking]);

  const handleCompareBrandToggle = useCallback(
    (brand) => {
      setCompareBrands((previous) => {
        if (previous.includes(brand)) {
          return previous.filter((item) => item !== brand);
        }

        if (previous.length >= COMPARE_LIMIT) {
          showToast(
            "Brand compare limit",
            `Select up to ${COMPARE_LIMIT} brands at once.`,
            "error",
          );
          return previous;
        }

        return [...previous, brand];
      });
    },
    [showToast],
  );

  const handleExport = useCallback(() => {
    const csv = buildCsvContent(filteredDevices);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const deviceLabel = deviceType === "all" ? "all-devices" : deviceType;
    const brandLabel =
      brandFilter === "all"
        ? "all-brands"
        : brandFilter.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const rangeLabel =
      datePreset === "custom"
        ? "custom-range"
        : datePreset.replace(/[^a-z0-9]+/g, "-");

    downloadCsv(
      csv,
      `launch-timing-${deviceLabel}-${brandLabel}-${rangeLabel}-${dateStamp}.csv`,
    );
    showToast("Export ready", `${filteredDevices.length} rows exported`, "success");
  }, [brandFilter, datePreset, deviceType, filteredDevices, showToast]);

  const scopeBrandCount = useMemo(
    () =>
      new Set(
        filteredDevices.map(
          (device) => String(device?.brand_name || "Unknown").trim() || "Unknown",
        ),
      ).size,
    [filteredDevices],
  );

  const summary = useMemo(
    () => buildSummaryStats(filteredDevices),
    [filteredDevices],
  );

  const launchSeries = useMemo(() => {
    const series = buildLaunchSeries(filteredDevices, groupBy);
    return groupBy === "year" ? series : series.slice(-12);
  }, [filteredDevices, groupBy]);

  const maxLaunchCount = useMemo(
    () => Math.max(...launchSeries.map((item) => item.count), 1),
    [launchSeries],
  );

  const gapHistogram = useMemo(
    () => buildGapHistogram(filteredDevices),
    [filteredDevices],
  );

  const maxHistogramCount = useMemo(
    () => Math.max(...gapHistogram.map((item) => item.count), 1),
    [gapHistogram],
  );

  const prediction = useMemo(
    () => buildPredictionModel(filteredDevices),
    [filteredDevices],
  );

  const topBrands = useMemo(
    () => buildBrandRanking(filteredDevices, 8),
    [filteredDevices],
  );

  const topCategories = useMemo(
    () => buildCategoryRanking(filteredDevices, 8),
    [filteredDevices],
  );

  const typeBreakdown = useMemo(
    () => buildTypeBreakdown(filteredDevices),
    [filteredDevices],
  );

  const brandCompareRows = useMemo(
    () => buildBrandCompareRows(dateScopedDevices, compareBrands),
    [compareBrands, dateScopedDevices],
  );

  const dataQuality = useMemo(
    () => buildDataQualitySummary(qualityScopeDevices),
    [qualityScopeDevices],
  );

  const breakdownRows = useMemo(() => {
    if (breakdownDimension === "category") {
      return topCategories.map((row) => ({
        key: row.label,
        label: row.label,
        count: row.count,
        avgGapDays: row.avgGapDays,
        saleCoverage: row.saleCoverage,
      }));
    }

    if (breakdownDimension === "type") {
      return typeBreakdown.map((row) => ({
        key: row.productType,
        label:
          PRODUCT_TYPE_OPTIONS.find((option) => option.value === row.productType)
            ?.label || row.productType,
        count: row.count,
        avgGapDays: row.avgGapDays,
        saleCoverage: row.saleCoverage,
      }));
    }

    return topBrands.map((row) => ({
      key: row.label,
      label: row.label,
      count: row.count,
      avgGapDays: row.avgGapDays,
      saleCoverage: row.saleCoverage,
    }));
  }, [breakdownDimension, topBrands, topCategories, typeBreakdown]);

  const maxBreakdownCount = useMemo(
    () => Math.max(...breakdownRows.map((row) => row.count), 1),
    [breakdownRows],
  );

  const totalBreakdownCount = useMemo(
    () => breakdownRows.reduce((sum, row) => sum + row.count, 0),
    [breakdownRows],
  );

  const topBrand = topBrands[0] || null;
  const latestDevices = useMemo(
    () => sortDevicesByLaunchDateDesc(filteredDevices).slice(0, 10),
    [filteredDevices],
  );
  const trackerDevices = useMemo(() => latestDevices.slice(0, 6), [latestDevices]);
  const activeMeta = PRODUCT_META[deviceType] || PRODUCT_META.all;
  const breakdownMeta = useMemo(
    () =>
      BREAKDOWN_DIMENSION_OPTIONS.find(
        (option) => option.value === breakdownDimension,
      ) || BREAKDOWN_DIMENSION_OPTIONS[0],
    [breakdownDimension],
  );
  const comparisonMatrixRows = useMemo(
    () => [
      {
        label: "Device count",
        values: brandCompareRows.map((row) => formatMetricValue(row.count)),
      },
      {
        label: "Sale coverage",
        values: brandCompareRows.map((row) => `${row.saleCoverage}%`),
      },
      {
        label: "Average gap (days)",
        values: brandCompareRows.map((row) =>
          row.avgGapDays === null ? "N/A" : formatMetricValue(row.avgGapDays),
        ),
      },
      {
        label: "Median gap (days)",
        values: brandCompareRows.map((row) =>
          row.medianGapDays === null
            ? "N/A"
            : formatMetricValue(row.medianGapDays),
        ),
      },
      {
        label: "Min / Max gap",
        values: brandCompareRows.map((row) => {
          if (row.minGapDays === null || row.maxGapDays === null) return "N/A";
          return `${formatMetricValue(row.minGapDays)} / ${formatMetricValue(
            row.maxGapDays,
          )}`;
        }),
      },
      {
        label: "Within 30 days",
        values: brandCompareRows.map((row) => `${row.within30DaysRate}%`),
      },
    ],
    [brandCompareRows],
  );
  const highlightedFlaggedRows = useMemo(
    () => dataQuality.flaggedRows.slice(0, 4),
    [dataQuality.flaggedRows],
  );

  const getTrackerSpeedMeta = useCallback((gapValue) => {
    const gap = Number(gapValue);
    if (!Number.isFinite(gap)) {
      return {
        label: "Unknown",
        className: "border-slate-200 bg-slate-50 text-slate-600",
      };
    }
    if (gap <= 14) {
      return {
        label: "Fast",
        className: "border-emerald-200 bg-emerald-50 text-emerald-700",
      };
    }
    if (gap <= 60) {
      return {
        label: "Moderate",
        className: "border-amber-200 bg-amber-50 text-amber-700",
      };
    }
    return {
      label: "Slow",
      className: "border-rose-200 bg-rose-50 text-rose-700",
    };
  }, []);

  const renderBreakdownContent = () => {
    if (!breakdownRows.length) {
      return (
        <div >
          <p >No breakdown data found</p>
          <p >
            Add more tagged devices to populate this section.
          </p>
        </div>
      );
    }

    if (breakdownView === "cards") {
      return (
        <div >
          {breakdownRows.map((row, index) => (
            <div
              key={row.key}

            >
              <div >
                <div >
                  <p >
                    {row.label}
                  </p>
                  <p >
                    Sale coverage {row.saleCoverage}%
                  </p>
                </div>
                <span

                >
                  {index + 1}
                </span>
              </div>

              <div >
                <div >
                  <p >
                    Count
                  </p>
                  <p >
                    {row.count}
                  </p>
                </div>
                <div >
                  <p >
                    Avg gap
                  </p>
                  <p >
                    {row.avgGapDays === null
                      ? "N/A"
                      : `${formatMetricValue(row.avgGapDays)}d`}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (breakdownView === "share") {
      return (
        <div>
          <div >
            {breakdownRows.map((row, index) => (
              <div
                key={row.key}


              />
            ))}
          </div>

          <div >
            {breakdownRows.map((row, index) => {
              const share = totalBreakdownCount
                ? Math.round((row.count / totalBreakdownCount) * 100)
                : 0;

              return (
                <div key={row.key} >
                  <span

                  />
                  <div >
                    <div >
                      <p >
                        {row.label}
                      </p>
                      <p >
                        {share}%
                      </p>
                    </div>
                    <p >
                      {row.count} devices | Sale coverage {row.saleCoverage}% |
                      Avg gap{" "}
                      {row.avgGapDays === null
                        ? "N/A"
                        : `${formatMetricValue(row.avgGapDays)}d`}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    return (
      <div >
        <div >
          <span>{breakdownMeta.label}</span>
          <span >Visual</span>
          <span >Devices</span>
          <span >Sale coverage</span>
          <span >Avg. gap</span>
        </div>

        <div >
          {breakdownRows.map((row, index) => (
            <div
              key={row.key}

            >
              <div >
                <p >{row.label}</p>
              </div>
              <div >
                <div >
                  <div


                  />
                </div>
              </div>
              <span >
                {row.count}
              </span>
              <span >{row.saleCoverage}%</span>
              <span >
                {row.avgGapDays === null
                  ? "N/A"
                  : `${formatMetricValue(row.avgGapDays)}d`}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="launch-timing-report">
      <div >
        {toasts.map((toast) => (
          <div
            key={toast.id}

          >
            {toast.type === "success" ? (
              <FaCheckCircle  />
            ) : (
              <FaExclamationCircle  />
            )}
            <div >
              <p >{toast.title}</p>
              <p >{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}

            >
              <FaTimes  />
            </button>
          </div>
        ))}
      </div>

      <section className="launch-timing-report__header-panel">
        <div className="launch-timing-report__header-content">
          <div className="launch-timing-report__hero">
            <div className="launch-timing-report__hero-copy">
              <p >
                Reports
              </p>
              <h1 >
                Launch Timing Report
              </h1>
              <p >
                Track how long it takes for products to move from launch to sale
                start across smartphones, laptops, TVs and all devices. Compare
                brands, analyze timing distribution, export reports and monitor
                data quality.
              </p>
            </div>

            <div className="launch-timing-report__hero-actions">
              <button
                type="button"
                onClick={handleExport}
                disabled={!filteredDevices.length}

              >
                <FaDownload  />
                Export CSV
              </button>
              <button
                type="button"
                onClick={fetchReportData}
                disabled={loading}

              >
                <FaSyncAlt  />
                {loading ? "Refreshing..." : "Refresh"}
              </button>
            </div>
          </div>

          <AdminWorkspaceTabs group="reports" />

          <div className="launch-timing-report__filters-layout">
            <div className="launch-timing-report__filter-content">
              <div className="launch-timing-report__filter-groups">
                <div>
                  <p >
                    Device family
                  </p>
                  <div className="launch-timing-report__device-family-options">
                    {PRODUCT_TYPE_OPTIONS.map((option) => {
                      const meta = PRODUCT_META[option.value] || PRODUCT_META.all;
                      const Icon = meta.icon;
                      const isActive = option.value === deviceType;

                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setDeviceType(option.value)}

                        >
                          <Icon  />
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p >
                    Launch date range
                  </p>
                  <SelectionGroup
                    options={DATE_RANGE_OPTIONS}
                    value={datePreset}
                    onChange={setDatePreset}
                  />
                </div>
              </div>

              <div className="launch-timing-report__date-fields">
                <label >
                  <span >
                    <FaFilter  />
                    Brand
                  </span>
                  <select
                    value={brandFilter}
                    onChange={(event) => setBrandFilter(event.target.value)}

                  >
                    <option value="all">All brands</option>
                    {brandOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label >
                  <span >
                    Start date
                  </span>
                  <input
                    type="date"
                    value={
                      datePreset === "custom"
                        ? customStartDate
                        : resolvedDateRange.start
                    }
                    onChange={(event) => {
                      setDatePreset("custom");
                      setCustomStartDate(event.target.value);
                    }}

                  />
                </label>

                <label >
                  <span >
                    End date
                  </span>
                  <input
                    type="date"
                    value={
                      datePreset === "custom"
                        ? customEndDate
                        : resolvedDateRange.end
                    }
                    onChange={(event) => {
                      setDatePreset("custom");
                      setCustomEndDate(event.target.value);
                    }}

                  />
                </label>
              </div>
            </div>

            <aside className="launch-timing-report__scope">
              <p >Current scope</p>
              <div className="launch-timing-report__scope-grid">
                <div className="launch-timing-report__scope-item">
                  <span >
                    <FaLayerGroup  />
                  </span>
                  <div>
                    <p >
                      Device family
                    </p>
                    <p >
                      {PRODUCT_TYPE_OPTIONS.find((option) => option.value === deviceType)
                        ?.label || "All devices"}
                    </p>
                  </div>
                </div>

                <div className="launch-timing-report__scope-item">
                  <span >
                    <FaIndustry  />
                  </span>
                  <div>
                    <p >
                      Brand
                    </p>
                    <p >
                      {brandFilter === "all" ? "All brands" : brandFilter}
                    </p>
                  </div>
                </div>

                <div className="launch-timing-report__scope-item">
                  <span >
                    <FaCalendarAlt  />
                  </span>
                  <div>
                    <p >
                      Date range
                    </p>
                    <p >
                      {formatDateRangeLabel(
                        datePreset,
                        resolvedDateRange.start,
                        resolvedDateRange.end,
                      )}
                    </p>
                  </div>
                </div>

                <div className="launch-timing-report__scope-item">
                  <span >
                    <FaSignal  />
                  </span>
                  <div>
                    <p >
                      Visible devices
                    </p>
                    <p >
                      {summary.totalDevices.toLocaleString()} devices
                    </p>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {error ? (
        <div >
          {error}
        </div>
      ) : null}

      {loading ? (
        <div >
          <div >
            <FaSpinner  />
            <p >
              Loading launch timing analytics...
            </p>
            <p >
              Pulling launch dates, sale dates, brand data, and historical timing
              windows.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="launch-timing-report__metrics">
            <StatCard
              icon={FaLayerGroup}
              label="Tracked devices"
              value={summary.totalDevices}
              helper="100% of scope"
              tone="slate"
            />
            <StatCard
              icon={FaIndustry}
              label="Brands in scope"
              value={scopeBrandCount}
              helper="Across visible devices"
              tone="cyan"
            />
            <StatCard
              icon={FaTags}
              label="Top brand"
              value={topBrand?.label || "N/A"}
              helper={
                topBrand
                  ? `${topBrand.count} devices`
                  : "No brand leader"
              }
              tone="sky"
            />
            <StatCard
              icon={FaCalendarAlt}
              label="Launch records"
              value={summary.launchedDevices}
              helper="Total launches"
              tone="sky"
            />
            <StatCard
              icon={FaSignal}
              label="Sale records"
              value={summary.saleTaggedDevices}
              helper={`${summary.totalDevices ? Math.round((summary.saleTaggedDevices / summary.totalDevices) * 100) : 0}% coverage`}
              tone="emerald"
            />
            <StatCard
              icon={FaClock}
              label="Average gap"
              value={
                summary.avgGapDays === null
                  ? "N/A"
                  : formatMetricValue(summary.avgGapDays)
              }
              helper="Launch to sale"
              tone="indigo"
              suffix={summary.avgGapDays === null ? "" : "days"}
            />
            <StatCard
              icon={FaChartLine}
              label="Maximum gap"
              value={
                summary.maxGapDays === null
                  ? "N/A"
                  : formatMetricValue(summary.maxGapDays)
              }
              helper="Longest to sale"
              tone="rose"
              suffix={summary.maxGapDays === null ? "" : "days"}
            />
          </div>

          <div className="launch-timing-report__primary-analytics">
            <section >
              <div >
                <div >
                  <div >
                    <div>
                      <h2 >
                        4. Launch volume by year/month/week
                      </h2>
                      <p >
                        How many devices were launched in each selected time bucket.
                      </p>
                    </div>
                    <span >
                      {launchSeries.length} periods
                    </span>
                  </div>

                  <div >
                    <SelectionGroup
                      options={TIMELINE_VIEW_OPTIONS}
                      value={timelineView}
                      onChange={setTimelineView}
                    />
                    <SelectionGroup
                      options={GROUP_OPTIONS}
                      value={groupBy}
                      onChange={setGroupBy}
                    />
                  </div>
                </div>
              </div>

              <div >
                <TimelineChart
                  series={launchSeries}
                  maxValue={maxLaunchCount}
                  view={timelineView}
                />
              </div>
            </section>

            <section >
              <div >
                <div >
                  <div>
                    <h2 >
                      5. Prediction window
                    </h2>
                    <p >
                      Historical probability that sale starts by a target window.
                    </p>
                  </div>
                  <span >
                    Sample {prediction?.sampleSize || 0}
                  </span>
                </div>
              </div>

              <div >
                {prediction ? (
                  <>
                    {[
                      {
                        label: "By launch day",
                        value: prediction.withinLaunchDay,
                        color: "bg-violet-500",
                      },
                      {
                        label: "Within 7 days",
                        value: prediction.within7Days,
                        color: "bg-violet-500",
                      },
                      {
                        label: "Within 30 days",
                        value: prediction.within30Days,
                        color: "bg-violet-500",
                      },
                      {
                        label: "Within 60 days",
                        value: prediction.within60Days,
                        color: "bg-violet-500",
                      },
                    ].map((row) => (
                      <div key={row.label}>
                        <div >
                          <span >
                            {row.label}
                          </span>
                          <span >
                            {row.value}%
                          </span>
                        </div>
                        <div >
                          <div


                          />
                        </div>
                      </div>
                    ))}

                    <div >
                      <p >
                        Most common timing window
                      </p>
                      <p >
                        {prediction.strongestBucket?.label || "N/A"}
                      </p>
                      <p >
                        Median launch-to-sale gap is{" "}
                        <span >
                          {formatMetricValue(prediction.medianGapDays)}
                        </span>{" "}
                        days, and 75% of the sample lands within{" "}
                        <span >
                          {formatMetricValue(prediction.upperQuartileGapDays)}
                        </span>{" "}
                        days.
                      </p>
                    </div>
                  </>
                ) : (
                  <div >
                    <p >
                      Not enough launch-to-sale pairs yet
                    </p>
                    <p >
                      Add sale start dates to devices to generate probability ranges.
                    </p>
                  </div>
                )}
              </div>
            </section>
          </div>

          <div className="launch-timing-report__secondary-analytics">
            <section >
              <div >
                <div >
                  <div>
                    <h2 >
                      6. Launch to sale distribution
                    </h2>
                    <p >
                      Frequency of devices grouped by launch-to-sale delay bucket.
                    </p>
                  </div>
                  <span >
                    {summary.comparableDevices} comparable devices
                  </span>
                </div>
              </div>

              <div >
                {gapHistogram.map((bucket, index) => (
                  <div key={bucket.key}>
                    <div >
                      <span >
                        {bucket.label}
                      </span>
                      <span >
                        {bucket.count}
                      </span>
                    </div>
                    <div >
                      <div


                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section >
              <div >
                <div >
                  <div >
                    <div>
                      <h2 >
                        7. Statistical breakdown
                      </h2>
                      <p >
                        Switch between brand-wise, category-wise, and device-type
                        comparisons with different graph styles.
                      </p>
                    </div>
                    <span >
                      {breakdownRows.length} rows
                    </span>
                  </div>

                  <div >
                    <div>
                      <p >
                        Breakdown by
                      </p>
                      <select
                        value={breakdownDimension}
                        onChange={(event) => setBreakdownDimension(event.target.value)}

                      >
                        {BREAKDOWN_DIMENSION_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <p >
                        Graph style
                      </p>
                      <SelectionGroup
                        options={BREAKDOWN_VIEW_OPTIONS}
                        value={breakdownView}
                        onChange={setBreakdownView}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div >
                <div >
                  <p >
                    Active breakdown
                  </p>
                  <p >
                    {breakdownMeta.label}
                  </p>
                  <p >
                    The current scope includes{" "}
                    <span >
                      {summary.totalDevices}
                    </span>{" "}
                    devices across{" "}
                    <span >
                      {breakdownRows.length}
                    </span>{" "}
                    visible {breakdownMeta.label.toLowerCase()} rows.
                  </p>
                </div>

                {renderBreakdownContent()}
              </div>
            </section>
          </div>

          <div className="launch-timing-report__comparison-analytics">
            <section >
              <div >
                <div >
                  <div >
                    <div>
                      <h2 >
                        8. Brand compare mode
                      </h2>
                      <p >
                        Compare up to {COMPARE_LIMIT} brands inside the current
                        device family and date range.
                      </p>
                    </div>
                    <span >
                      {compareBrands.length} selected
                    </span>
                  </div>

                  <div >
                    {compareBrandOptions.length ? (
                      compareBrandOptions.map((brand) => {
                        const active = compareBrands.includes(brand);
                        return (
                          <button
                            key={brand}
                            type="button"
                            onClick={() => handleCompareBrandToggle(brand)}

                          >
                            {brand}
                          </button>
                        );
                      })
                    ) : (
                      <div >
                        No brand options available for this date scope.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div >
                {brandCompareRows.length ? (
                  <div className="launch-timing-report__table-scroll">
                    <CommonTable >
                      <thead>
                        <tr>
                          <th>
                            Metric
                          </th>
                          {brandCompareRows.map((row, index) => (
                            <th
                              key={row.brand}

                            >
                              <div >
                                <span

                                >
                                  {index + 1}
                                </span>
                                <span >
                                  {row.brand}
                                </span>
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {comparisonMatrixRows.map((metric) => (
                          <tr key={metric.label}>
                            <td>
                              {metric.label}
                            </td>
                            {metric.values.map((value, valueIndex) => (
                              <td
                                key={`${metric.label}-${valueIndex}`}

                              >
                                {value}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </CommonTable>
                  </div>
                ) : (
                  <div >
                    <p >
                      Select brands to compare
                    </p>
                    <p >
                      Compare mode uses the current device family and date range,
                      but it stays independent from the single brand filter above.
                    </p>
                  </div>
                )}
              </div>
            </section>

            <section >
              <div >
                <div >
                  <div>
                    <h2 >
                      9. Data quality panel
                    </h2>
                    <p >
                      Quality checks stay on the selected device family and brand
                      scope, even when the date filter hides rows with missing launch dates.
                    </p>
                  </div>
                  <span >
                    {dataQuality.flaggedDevicesCount} flagged
                  </span>
                </div>
              </div>

              <div >
                <div >
                  <div >
                    <p >
                      Flagged devices
                    </p>
                    <p >
                      {dataQuality.flaggedDevicesCount}
                    </p>
                    <p >
                      {dataQuality.totalDevices
                        ? `${((dataQuality.flaggedDevicesCount / dataQuality.totalDevices) * 100).toFixed(1)}% of total`
                        : "0% of total"}
                    </p>
                  </div>

                  {dataQuality.issueCards.slice(0, 4).map((item, index) => (
                    <div
                      key={item.key}

                    >
                      <p >
                        {item.label}
                      </p>
                      <p >
                        {item.count}
                      </p>
                      <p >{item.helper}</p>
                    </div>
                  ))}
                </div>

                {highlightedFlaggedRows.length ? (
                  <div className="launch-timing-report__table-scroll">
                    <CommonTable >
                      <thead>
                        <tr>
                          {[
                            "Product name",
                            "Brand",
                            "Category",
                            "Type",
                            "Issues",
                            "Launch date",
                            "Sale date",
                          ].map((label) => (
                            <th
                              key={label}

                            >
                              {label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {highlightedFlaggedRows.map((device) => (
                          <tr key={`${device.product_type}-${device.product_id}`}>
                            <td>
                              {device.product_name}
                            </td>
                            <td>
                              {device.brand_name || "Unknown"}
                            </td>
                            <td>
                              {device.category || "Uncategorized"}
                            </td>
                            <td>
                              {device.product_type || "Unknown"}
                            </td>
                            <td>
                              <div >
                                {device.issues.map((issue) => (
                                  <span
                                    key={`${device.product_id}-${issue}`}

                                  >
                                    {issue}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td>
                              {formatShortDate(device.launch_date)}
                            </td>
                            <td>
                              {formatShortDate(device.sale_start_date)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </CommonTable>
                  </div>
                ) : (
                  <div >
                    <p >
                      No major quality issues detected
                    </p>
                    <p >
                      The selected device and brand scope looks clean right now.
                    </p>
                  </div>
                )}

                {highlightedFlaggedRows.length ? (
                  <div >
                    View all flagged devices -&gt;
                  </div>
                ) : null}
              </div>
            </section>
          </div>

          <section >
            <div >
              <div >
                <div>
                  <h2 >
                    10. Launch to sale tracker
                  </h2>
                  <p >
                    Latest devices in the selected filter with their launch and sale timing.
                  </p>
                </div>
                <span >
                  Showing {trackerDevices.length}
                </span>
              </div>
            </div>

            <div >
              <div >
                {trackerDevices.length ? (
                  trackerDevices.map((device) => {
                  const meta = PRODUCT_META[device.product_type] || PRODUCT_META.all;
                  const Icon = meta.icon;
                  const paceMeta = getTrackerSpeedMeta(device.sale_gap_days);

                  return (
                    <article
                      key={`${device.product_type}-${device.product_id}`}

                    >
                      <div >
                        <div >
                          <Icon  />
                        </div>
                        <div >
                          <p >
                            {PRODUCT_TYPE_OPTIONS.find(
                              (option) => option.value === device.product_type,
                            )?.label || "Device"}
                          </p>
                          <p >
                            {device.product_name}
                          </p>
                          <p >
                            {[device.brand_name, device.category]
                              .filter(Boolean)
                              .join(" - ")}
                          </p>
                        </div>
                      </div>

                      <div >
                        <div >
                          <p >
                            Launch
                          </p>
                          <p >
                            {formatShortDate(device.launch_date)}
                          </p>
                        </div>
                        <div >
                          <p >
                            Available
                          </p>
                          <p >
                            {formatShortDate(
                              device.available_date ||
                                device.predicted_available_date ||
                                device.sale_start_date,
                            )}
                          </p>
                          <p >
                            {device.available_date_label || (device.predicted_available_date ? "Predicted" : "Confirmed")}
                          </p>
                        </div>
                        <div >
                          <p >
                            Best Price
                          </p>
                          <p >
                            {device.best_price != null
                              ? `Rs ${Number(device.best_price).toLocaleString("en-IN")}`
                              : "N/A"}
                          </p>
                        </div>
                      </div>

                      <div >
                        <span

                        >
                          {formatGapLabel(device.sale_gap_days)}
                        </span>
                        <span

                        >
                          {paceMeta.label}
                        </span>
                      </div>
                    </article>
                  );
                  })
                ) : (
                  <div >
                    <p >
                      No device timing rows found
                    </p>
                    <p >
                      Change the filters or widen the date range to populate this tracker.
                    </p>
                  </div>
                )}
              </div>

              {latestDevices.length > trackerDevices.length ? (
                <div >
                  View all devices -&gt;
                </div>
              ) : null}
            </div>
          </section>
        </>
      )}
    </div>
  );
};

export default LaunchTimingReport;



