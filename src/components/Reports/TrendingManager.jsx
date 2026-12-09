import CommonTable from "../Ui/CommonTable";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  FaArrowUp,
  FaCalendarAlt,
  FaChartLine,
  FaCheck,
  FaChevronDown,
  FaDownload,
  FaEdit,
  FaEllipsisH,
  FaEye,
  FaFilter,
  FaFire,
  FaMousePointer,
  FaPlus,
  FaRedo,
  FaRocket,
  FaSearch,
  FaSpinner,
  FaTimes,
} from "react-icons/fa";
import { buildUrl, getAuthToken } from "../../api";
import AdminWorkspaceTabs from "../Ui/AdminWorkspaceTabs";
import "./TrendingManager.css";

const HEADER_COPY = {
  manager: {
    title: "Trending management",
    subtitle:
      "Curate and review trending product sections displayed across MobileX.",
  },
  rules: {
    title: "Trending Rules",
    subtitle:
      "Review automatic ranking logic, active rules, and ranking boosts across the platform.",
  },
};

const QUICK_ACTIONS = [
  { label: "Create Boost", icon: FaRocket },
];

const SURFACE_CLASS = "border border-slate-200 bg-white";
const FIELD_CLASS =
  "h-11 w-full border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-[#345CFF] focus:ring-0";
const SECONDARY_BUTTON_CLASS =
  "inline-flex h-11 items-center justify-center gap-2 border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400";
const PRIMARY_BUTTON_CLASS =
  "inline-flex h-11 items-center justify-center gap-2 border border-[#345CFF] bg-[#345CFF] px-4 text-sm font-semibold text-white transition hover:bg-[#274eef] disabled:cursor-not-allowed disabled:border-[#9db3ff] disabled:bg-[#9db3ff]";

const STATUS_STYLES = {
  Manual: "bg-emerald-50 text-emerald-700",
  Auto: "bg-blue-50 text-[#345CFF]",
};

const TRENDING_ROW_LIMIT = 200;
const TRENDING_VIEW_TABS = [
  { value: "trending", label: "Trending now" },
  { value: "views", label: "Most viewed" },
  { value: "comparisons", label: "Popular comparisons" },
];
const CUSTOM_BADGE_VALUE = "__custom_badge__";
const MANUAL_BADGE_OPTIONS = [
  "Editor Pick",
  "Brand Pick",
  "Sponsored Pick",
  "Launch Spotlight",
  "Deal Spotlight",
  "Best Value",
  "Top Seller",
  "Campaign Pick",
];
const MANUAL_BADGE_OPTION_SET = new Set(MANUAL_BADGE_OPTIONS);

const toFiniteNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const formatProductType = (value) =>
  String(value || "Product")
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

const formatCompactNumber = (value) => {
  const number = toFiniteNumber(value, 0);
  if (number >= 10000000) return `${(number / 10000000).toFixed(1)}Cr`;
  if (number >= 100000) return `${(number / 100000).toFixed(1)}L`;
  if (number >= 1000) return `${(number / 1000).toFixed(1)}K`;
  return String(Math.round(number));
};

const formatNumber = (value) =>
  new Intl.NumberFormat("en-IN").format(Math.round(toFiniteNumber(value, 0)));

const formatScore = (value) => {
  const number = toFiniteNumber(value, 0);
  return Number.isInteger(number) ? String(number) : number.toFixed(1);
};

const formatUpdatedAt = (value) => {
  if (!value) return "Not calculated yet";
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return String(value);
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestamp));
};

const formatScheduleAt = (value) => {
  if (!value) return "Not scheduled";
  const timestamp = new Date(value);
  if (!Number.isFinite(timestamp.getTime())) return String(value);
  return `${new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(timestamp)} IST`;
};

const toDateTimeLocal = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};

const normalizeTrendingRow = (row, index) => {
  const manualBoostConfigured = Boolean(row?.manual_boost);
  const manualBoost = Boolean(row?.manual_boost_active);
  const manualPriority = Math.max(0, Math.floor(toFiniteNumber(row?.manual_priority, 0)));
  const trendingScore = toFiniteNumber(row?.trending_score, 0);
  const views7d = toFiniteNumber(row?.views_7d, 0);
  const viewsPrev7d = toFiniteNumber(row?.views_prev_7d, 0);
  const compares7d = toFiniteNumber(row?.compares_7d, 0);
  const ctr = views7d > 0 ? (compares7d / views7d) * 100 : 0;
  const productType = formatProductType(row?.product_type);
  const name = String(row?.name || "Unnamed product");
  const manualBadge = row?.manual_badge ? String(row.manual_badge).trim() : "";
  const autoBadge = row?.auto_badge ? String(row.auto_badge).trim() : "";
  const displayBadge = row?.display_badge
    ? String(row.display_badge).trim()
    : manualBadge || autoBadge;

  return {
    raw: row,
    productId: Number(row?.product_id),
    rank: index + 1,
    name,
    subtitle: "",
    brand: row?.brand || "Unknown",
    category: productType,
    deviceType: productType,
    hookScore: Math.round(toFiniteNumber(row?.hook_score, 0)),
    trendingScore: formatScore(trendingScore),
    trendDirection: views7d >= viewsPrev7d ? "up" : "down",
    impressions: formatCompactNumber(views7d),
    ctr: `${ctr.toFixed(1)}%`,
    boostStatus: manualBoost ? "Manual" : "Auto",
    boostType: manualBoost ? "Manual Boost" : "Auto Ranking",
    boostUntil: manualBoost
      ? `Priority ${manualPriority} · until ${formatUpdatedAt(row?.manual_ends_at)}`
      : manualBoostConfigured
        ? "Expired boost"
        : "Auto ranked",
    boostMeta: manualBoost
      ? [displayBadge || "Manual boost active", row?.manual_reason]
          .filter(Boolean)
          .join(" · ")
      : displayBadge || `${formatCompactNumber(compares7d)} compares in 7d`,
    manualBoost,
    manualBoostConfigured,
    manualPriority,
    manualBadge,
    autoBadge,
    displayBadge,
    views7d,
    viewsPrev7d,
    compares7d,
    searchSelections7d: toFiniteNumber(row?.search_selections_7d, 0),
    automaticRank: Math.max(0, Math.floor(toFiniteNumber(row?.ranking_position, 0))),
    calculatedRank: Math.max(0, Math.floor(toFiniteNumber(row?.automatic_rank, 0))),
    manualStartsAt: row?.manual_starts_at || "",
    manualEndsAt: row?.manual_ends_at || "",
    manualReason: row?.manual_reason || "",
    viewsTotal: toFiniteNumber(row?.views_total, 0),
    comparesTotal: toFiniteNumber(row?.compares_total, 0),
    calculatedAt: row?.calculated_at || null,
  };
};

const SelectField = ({ value, onChange, children, className = "", ...props }) => (
  <select
    {...props}
    className={`trending-select ${className}`.trim()}
    value={value}
    onChange={onChange}
  >
    {children}
  </select>
);

const SummaryCard = ({ icon, iconClassName, label, value, delta }) => (
  <article className="trending-summary-card">
    <div className="trending-summary-card-content">
      <div>
        <p className="trending-summary-label">{label}</p>
        <p className="trending-summary-value">
          {value}
        </p>
        <p className="trending-summary-delta">
          <FaArrowUp aria-hidden="true" />
          <span>{delta}</span>
        </p>
      </div>
      <div className={`trending-summary-icon ${iconClassName || ""}`}>
        {React.createElement(icon, { className: "text-lg" })}
      </div>
    </div>
  </article>
);

const BadgeDropdown = ({ value, onSelect, open, onToggle, onClose }) => {
  const options = [
    { value: "", label: "Auto badge", meta: "Ranking based" },
    ...MANUAL_BADGE_OPTIONS.map((badge) => ({
      value: badge,
      label: badge,
      meta: "Manual badge",
    })),
    {
      value: CUSTOM_BADGE_VALUE,
      label: "Custom promotional badge",
      meta: "Business campaign",
    },
  ];
  const selected =
    options.find((option) => option.value === value) || options[0];

  return (
    <div >
      <button
        type="button"
        onClick={onToggle}
        onBlur={(event) => {
          if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) {
            onClose();
          }
        }}

      >
        <span>
          <span >
            {selected.label}
          </span>
          <span >
            {selected.meta}
          </span>
        </span>
        <FaChevronDown

        />
      </button>

      {open ? (
        <div
          tabIndex={-1}

        >
          <div >
            {options.map((option) => {
              const active = option.value === value;
              return (
                <button
                  key={option.value || "auto"}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => onSelect(option.value)}

                >
                  <span>
                    <span >{option.label}</span>
                    <span

                    >
                      {option.meta}
                    </span>
                  </span>
                  {active ? <FaCheck  /> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
};

const TrendingManager = () => {
  const [searchParams] = useSearchParams();
  const section = searchParams.get("section") || "manager";
  const headerCopy = HEADER_COPY[section] || HEADER_COPY.manager;

  const [viewMode, setViewMode] = useState("trending");
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [brandFilter, setBrandFilter] = useState("all");
  const [deviceFilter, setDeviceFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [periodFilter, setPeriodFilter] = useState("7d");
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [currentPage, setCurrentPage] = useState(1);
  const [apiRows, setApiRows] = useState([]);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [refreshStatus, setRefreshStatus] = useState(null);
  const [refreshStatusError, setRefreshStatusError] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingBoost, setSavingBoost] = useState(false);
  const [error, setError] = useState("");
  const [boostDraft, setBoostDraft] = useState(null);
  const [badgeDropdownOpen, setBadgeDropdownOpen] = useState(false);

  const authHeaders = useCallback(() => {
    const token = getAuthToken();
    return {
      Authorization: token ? `Bearer ${token}` : "",
      "Content-Type": "application/json",
    };
  }, []);

  const fetchTrendingRows = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        buildUrl(`/api/admin/trending?limit=${TRENDING_ROW_LIMIT}`),
        {
          method: "GET",
          headers: authHeaders(),
        },
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      setApiRows(Array.isArray(payload?.results) ? payload.results : []);
      setUpdatedAt(payload?.updated_at || null);
      try {
        const statusResponse = await fetch(buildUrl("/api/admin/trending/status"), {
          method: "GET",
          headers: authHeaders(),
        });
        if (!statusResponse.ok) throw new Error(`HTTP ${statusResponse.status}`);
        setRefreshStatus(await statusResponse.json());
        setRefreshStatusError("");
      } catch {
        setRefreshStatusError("Could not load automatic refresh status.");
      }
    } catch {
      setError("Failed to load live trending data from server.");
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  const recomputeTrendingRows = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(buildUrl("/api/admin/trending/recompute"), {
        method: "POST",
        headers: authHeaders(),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await fetchTrendingRows();
    } catch {
      setError("Failed to recompute trending scores.");
      setLoading(false);
    }
  }, [authHeaders, fetchTrendingRows]);

  const openBoostEditor = useCallback((row = null) => {
    const manualBadge = row?.manualBadge || "";
    const defaultStartsAt = new Date();
    const defaultEndsAt = new Date(defaultStartsAt.getTime() + 24 * 60 * 60 * 1000);
    setBadgeDropdownOpen(false);
    setBoostDraft({
      productId: row?.productId ? String(row.productId) : "",
      productName: row?.name || "",
      manualBoost: row ? Boolean(row.manualBoost) : true,
      manualPriority: row ? String(row.manualPriority || 0) : "1",
      manualBadge,
      manualBadgePreset: manualBadge
        ? MANUAL_BADGE_OPTION_SET.has(manualBadge)
          ? manualBadge
          : CUSTOM_BADGE_VALUE
        : "",
      manualStartsAt: toDateTimeLocal(row?.manualStartsAt) || toDateTimeLocal(defaultStartsAt),
      manualEndsAt: toDateTimeLocal(row?.manualEndsAt) || toDateTimeLocal(defaultEndsAt),
      manualReason: row?.manualReason || "",
    });
  }, []);

  const saveBoostDraft = useCallback(async () => {
    if (!boostDraft) return;
    const productId = Number(boostDraft.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      setError("Enter a valid product id before saving boost.");
      return;
    }
    const startDate = new Date(boostDraft.manualStartsAt);
    const endDate = new Date(boostDraft.manualEndsAt);
    if (
      boostDraft.manualBoost &&
      (!boostDraft.manualStartsAt ||
        !boostDraft.manualEndsAt ||
        !Number.isFinite(startDate.getTime()) ||
        !Number.isFinite(endDate.getTime()) ||
        endDate <= startDate ||
        !String(boostDraft.manualReason || "").trim())
    ) {
      setError("An enabled boost needs a valid start, later end, and reason.");
      return;
    }

    setSavingBoost(true);
    setError("");
    try {
      const manualBoost = Boolean(boostDraft.manualBoost);
      const response = await fetch(buildUrl("/api/admin/trending/boost"), {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          product_id: productId,
          manual_boost: manualBoost,
          manual_priority: manualBoost ? Number(boostDraft.manualPriority) || 0 : 0,
          manual_badge: manualBoost ? boostDraft.manualBadge || null : null,
          manual_starts_at: manualBoost ? startDate.toISOString() : null,
          manual_ends_at: manualBoost ? endDate.toISOString() : null,
          manual_reason: manualBoost ? String(boostDraft.manualReason).trim() : null,
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setBadgeDropdownOpen(false);
      setBoostDraft(null);
      await fetchTrendingRows();
    } catch {
      setError("Failed to save manual boost.");
    } finally {
      setSavingBoost(false);
    }
  }, [authHeaders, boostDraft, fetchTrendingRows]);

  const clearManualBoost = useCallback(
    async (row) => {
      if (!row?.productId) return;
      setSavingBoost(true);
      setError("");
      try {
        const response = await fetch(buildUrl("/api/admin/trending/boost"), {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({
            product_id: row.productId,
            manual_boost: false,
            manual_priority: 0,
            manual_badge: null,
          }),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        await fetchTrendingRows();
      } catch {
        setError("Failed to clear manual boost.");
      } finally {
        setSavingBoost(false);
      }
    },
    [authHeaders, fetchTrendingRows],
  );

  useEffect(() => {
    fetchTrendingRows();
  }, [fetchTrendingRows]);

  useEffect(() => {
    if (section === "rules") {
      setStatusFilter("auto");
      return;
    }

    if (section === "history") {
      setStatusFilter("manual");
      return;
    }

    setStatusFilter("all");
  }, [section]);

  const normalizedRows = useMemo(
    () => apiRows.map((row, index) => normalizeTrendingRow(row, index)),
    [apiRows],
  );

  const summaryCards = useMemo(() => {
    const totalViews = normalizedRows.reduce((sum, row) => sum + row.views7d, 0);
    const totalCompares = normalizedRows.reduce(
      (sum, row) => sum + row.compares7d,
      0,
    );
    const boosted = normalizedRows.filter((row) => row.manualBoost).length;
    const averageScore = normalizedRows.length
      ? normalizedRows.reduce(
          (sum, row) => sum + toFiniteNumber(row.raw?.trending_score, 0),
          0,
        ) / normalizedRows.length
      : 0;
    const compareRate = totalViews > 0 ? (totalCompares / totalViews) * 100 : 0;

    return [
      {
        label: "Trending Now",
        value: String(normalizedRows.length),
        delta: "Live",
        icon: FaFire,
        iconClassName: "bg-violet-50 text-violet-600",
      },
      {
        label: "7d Views",
        value: formatCompactNumber(totalViews),
        delta: "Live",
        icon: FaEye,
        iconClassName: "bg-blue-50 text-[#345CFF]",
      },
      {
        label: "7d Compares",
        value: formatCompactNumber(totalCompares),
        delta: "Live",
        icon: FaMousePointer,
        iconClassName: "bg-emerald-50 text-emerald-600",
      },
      {
        label: "Compare Rate",
        value: `${compareRate.toFixed(1)}%`,
        delta: `Avg ${averageScore.toFixed(1)}`,
        icon: FaChartLine,
        iconClassName: "bg-amber-50 text-amber-500",
      },
      {
        label: "Manual Boosts",
        value: String(boosted),
        delta: "Server",
        icon: FaRocket,
        iconClassName: "bg-rose-50 text-rose-500",
      },
    ];
  }, [normalizedRows]);

  const categories = useMemo(
    () => Array.from(new Set(normalizedRows.map((row) => row.category))).sort((left, right) => left.localeCompare(right)),
    [normalizedRows],
  );

  const brands = useMemo(
    () => Array.from(new Set(normalizedRows.map((row) => row.brand))).sort((left, right) => left.localeCompare(right)),
    [normalizedRows],
  );

  const deviceTypes = useMemo(
    () => Array.from(new Set(normalizedRows.map((row) => row.deviceType))).sort((left, right) => left.localeCompare(right)),
    [normalizedRows],
  );

  const filteredRows = useMemo(() => {
    const search = query.trim().toLowerCase();

    return normalizedRows.filter((row) => {
      if (
        statusFilter !== "all" &&
        row.boostStatus.toLowerCase() !== statusFilter
      ) {
        return false;
      }
      if (categoryFilter !== "all" && row.category !== categoryFilter) return false;
      if (brandFilter !== "all" && row.brand !== brandFilter) return false;
      if (deviceFilter !== "all" && row.deviceType !== deviceFilter) return false;

      if (!search) return true;

      return [row.name, row.brand, row.category]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(search));
    });
  }, [brandFilter, categoryFilter, deviceFilter, normalizedRows, query, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    brandFilter,
    categoryFilter,
    deviceFilter,
    normalizedRows,
    periodFilter,
    query,
    rowsPerPage,
    statusFilter,
    viewMode,
  ]);

  const sortedRows = useMemo(() => {
    const rows = [...filteredRows];
    if (viewMode === "views") {
      rows.sort((left, right) => {
        const leftValue = periodFilter === "all" ? left.viewsTotal : left.views7d;
        const rightValue = periodFilter === "all" ? right.viewsTotal : right.views7d;
        return rightValue - leftValue;
      });
    } else if (viewMode === "comparisons") {
      rows.sort((left, right) => {
        const leftValue =
          periodFilter === "all" ? left.comparesTotal : left.compares7d;
        const rightValue =
          periodFilter === "all" ? right.comparesTotal : right.compares7d;
        return rightValue - leftValue;
      });
    }

    return rows.map((row, index) => ({ ...row, displayPosition: index + 1 }));
  }, [filteredRows, periodFilter, viewMode]);

  const pageCount = Math.max(1, Math.ceil(sortedRows.length / rowsPerPage));
  const visibleRows = useMemo(
    () =>
      sortedRows.slice(
        (currentPage - 1) * rowsPerPage,
        currentPage * rowsPerPage,
      ),
    [currentPage, rowsPerPage, sortedRows],
  );
  const pageNumbers = useMemo(() => {
    const firstPage = Math.max(1, Math.min(currentPage - 1, pageCount - 3));
    return Array.from(
      { length: Math.min(4, pageCount) },
      (_, index) => firstPage + index,
    );
  }, [currentPage, pageCount]);

  const categoryBreakdown = useMemo(() => {
    const totals = normalizedRows.reduce((acc, row) => {
      acc[row.category] = (acc[row.category] || 0) + row.views7d;
      return acc;
    }, {});
    const max = Math.max(...Object.values(totals), 1);

    return Object.entries(totals)
      .sort((left, right) => right[1] - left[1])
      .slice(0, 5)
      .map(([label, value]) => ({
        label,
        value: formatCompactNumber(value),
        delta: `${normalizedRows.filter((row) => row.category === label).length} products`,
        width: Math.max(6, Math.round((value / max) * 100)),
      }));
  }, [normalizedRows]);

  const healthItems = useMemo(() => {
    const total = Math.max(normalizedRows.length, 1);
    const manual = normalizedRows.filter((row) => row.manualBoost).length;
    const auto = normalizedRows.length - manual;
    const items = [
      { label: "Manual", value: manual, color: "#4CB663" },
      { label: "Auto", value: auto, color: "#345CFF" },
    ];
    return items.map((item) => ({
      ...item,
      percent: `${Math.round((item.value / total) * 100)}%`,
    }));
  }, [normalizedRows]);

  const exportTrendingRows = () => {
    const csvValue = (value) => {
      const text = String(value ?? "");
      const safeText = /^[\t\r=+\-@]/.test(text) ? `'${text}` : text;
      return `"${safeText.replace(/"/g, '""')}"`;
    };
    const headers = [
      "Product",
      "Brand",
      "Category",
      `Views (${periodFilter === "all" ? "all time" : "7d"})`,
      "Trending score",
      "Position",
      "Status",
    ];
    const rows = sortedRows.map((row) => [
      row.name,
      row.brand,
      row.category,
      periodFilter === "all" ? row.viewsTotal : row.views7d,
      row.trendingScore,
      row.displayPosition,
      row.boostStatus,
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map(csvValue).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "trending-management.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <div className="trending-manager-page">
      <div className="admin-reference-screen trending-manager-content">
        <header className="admin-reference-heading trending-manager-heading">
          <div>
            <h1>
                {headerCopy.title}
            </h1>
            <p>
                {headerCopy.subtitle}
            </p>
          </div>

            <div className="admin-reference-heading-actions trending-manager-heading-actions">
              <button
                type="button"
                className="admin-action-button is-primary trending-add-button"
                onClick={() => openBoostEditor()}
              >
                <FaPlus aria-hidden="true" />
                Add trending item
              </button>
            </div>
        </header>

        <AdminWorkspaceTabs group="reports" />

        {error ? (
          <div className="admin-reference-error trending-error" role="alert">
            {error}
          </div>
        ) : null}

        <section className="trending-controls-card">
          <div className="trending-manager-tabs" role="tablist" aria-label="Trending views">
            {TRENDING_VIEW_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                className={`trending-manager-tab${viewMode === tab.value ? " is-active" : ""}`}
                onClick={() => setViewMode(tab.value)}
                role="tab"
                aria-selected={viewMode === tab.value}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="admin-reference-toolbar trending-filter-toolbar">
            <label className="admin-reference-search trending-search">
              <span className="sr-only">Search trending products</span>
              <FaSearch aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name, model or SKU..."
              />
            </label>

            <div className="trending-filter-field">
              <label>Category</label>
              <SelectField
                aria-label="Category"
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
              >
                <option value="all">Category: All</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </SelectField>
            </div>

            <div className="trending-filter-field">
              <label>Period</label>
              <SelectField
                aria-label="Period"
                value={periodFilter}
                onChange={(event) => setPeriodFilter(event.target.value)}
              >
                <option value="7d">Period: 7 days</option>
                <option value="all">Period: All time</option>
              </SelectField>
            </div>

            <div className="trending-filter-field">
              <label>Placement</label>
              <SelectField
                aria-label="Placement"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="all">Placement: All</option>
                <option value="manual">Manual</option>
                <option value="auto">Automatic</option>
              </SelectField>
            </div>

            <details className="trending-advanced-filters">
              <summary aria-label="Advanced filters and actions" title="Advanced filters and actions">
                <FaFilter aria-hidden="true" />
              </summary>
              <div className="trending-advanced-panel">
                <label className="trending-filter-field">
                  <span>Brand</span>
                  <SelectField
                    aria-label="Brand"
                    value={brandFilter}
                    onChange={(event) => setBrandFilter(event.target.value)}
                  >
                    <option value="all">All Brands</option>
                    {brands.map((brand) => (
                      <option key={brand} value={brand}>
                        {brand}
                      </option>
                    ))}
                  </SelectField>
                </label>
                <label className="trending-filter-field">
                  <span>Device</span>
                  <SelectField
                    aria-label="Device"
                    value={deviceFilter}
                    onChange={(event) => setDeviceFilter(event.target.value)}
                  >
                    <option value="all">All Devices</option>
                    {deviceTypes.map((deviceType) => (
                      <option key={deviceType} value={deviceType}>
                        {deviceType}
                      </option>
                    ))}
                  </SelectField>
                </label>
                <label className="trending-filter-field">
                  <span>Rows per page</span>
                  <SelectField
                    aria-label="Rows per page"
                    value={rowsPerPage}
                    onChange={(event) => setRowsPerPage(Number(event.target.value))}
                  >
                    {[5, 10, 20, 30].map((option) => (
                      <option key={option} value={option}>
                        {option} rows
                      </option>
                    ))}
                  </SelectField>
                </label>
                <div className="trending-advanced-actions">
                  <button
                    type="button"
                    onClick={recomputeTrendingRows}
                    disabled={loading}
                    className="trending-filter-action"
                  >
                    {loading ? <FaSpinner aria-hidden="true" /> : <FaRedo aria-hidden="true" />}
                    Recompute
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode("trending");
                      setQuery("");
                      setCategoryFilter("all");
                      setBrandFilter("all");
                      setDeviceFilter("all");
                      setPeriodFilter("7d");
                      setStatusFilter(section === "rules" ? "auto" : section === "history" ? "manual" : "all");
                    }}
                    className="trending-filter-action"
                  >
                    <FaRedo aria-hidden="true" />
                    Reset
                  </button>
                </div>
              </div>
            </details>

            <button
              type="button"
              className="admin-action-button trending-export-button"
              onClick={exportTrendingRows}
              disabled={filteredRows.length === 0}
            >
              <FaDownload aria-hidden="true" />
              Export
            </button>
          </div>

        </section>

        {loading ? (
          <div className="trending-state" role="status" aria-live="polite">
            <span>
              <FaSpinner aria-hidden="true" />
              Loading live trending data...
            </span>
          </div>
        ) : null}

        {!loading && visibleRows.length === 0 ? (
          <div className="trending-state">
            No trending products match the current filters.
          </div>
        ) : null}

        {!loading && visibleRows.length > 0 ? (
          <>
            <section className="trending-mobile-list" aria-label="Trending products">
              {visibleRows.map((row) => (
                <article
                  key={`mobile-${row.productId}-${row.rank}`}
                  className="trending-mobile-card"
                >
                  <div className="trending-mobile-card-content">
                    <div className="trending-mobile-card-heading">
                      <div className="trending-mobile-card-product">
                        <p>
                          {row.name}
                        </p>
                        <div className="trending-mobile-card-meta">
                          <span>{row.brand}</span>
                          <span >/</span>
                          <span>{row.category}</span>
                        </div>
                      </div>
                      <span className={`trending-status${row.manualBoost ? " is-manual" : ""}`}>
                        {row.boostStatus}
                      </span>
                    </div>

                    <div className="trending-mobile-card-metrics">
                      <div>
                        <p >
                          Rank
                        </p>
                        <p >Final #{row.displayPosition}</p>
                        <p >
                          Auto #{row.automaticRank || row.calculatedRank || "—"}
                        </p>
                      </div>
                      <div>
                        <p >
                          Trending Score
                        </p>
                        <p >{row.trendingScore}</p>
                      </div>
                      <div>
                        <p >
                          Views
                        </p>
                        <p >
                          {formatCompactNumber(
                            periodFilter === "all" ? row.viewsTotal : row.views7d,
                          )}
                        </p>
                      </div>
                      <div>
                        <p >
                          Search picks
                        </p>
                        <p >
                          {formatCompactNumber(row.searchSelections7d)}
                        </p>
                      </div>
                      <div>
                        <p >
                          Boost
                        </p>
                        <p >{row.boostUntil}</p>
                      </div>
                    </div>

                    <div className="trending-mobile-card-actions">
                      <button
                        type="button"
                        className="admin-action-button"
                        onClick={() => openBoostEditor(row)}
                      >
                        <FaEdit aria-hidden="true" />
                        Edit
                      </button>
                      {row.manualBoostConfigured ? (
                        <button
                          type="button"
                          className="admin-action-button"
                          onClick={() => clearManualBoost(row)}
                          disabled={savingBoost}
                        >
                          <FaEllipsisH aria-hidden="true" />
                          Clear
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              ))}
            </section>

            <section className="admin-reference-table-card trending-table-section">
              <div className="admin-reference-table-scroll">
                <CommonTable className="hooks-table-compact hooks-table-trending">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Category</th>
                      <th>Views</th>
                      <th>Trend score</th>
                      <th>Position</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleRows.map((row) => (
                      <tr
                        key={`${row.productId}-${row.rank}`}

                      >
                        <td>
                          <span className="hooks-table-product-name">{row.name}</span>
                        </td>
                        <td>
                          {row.category}
                        </td>
                        <td>
                          {formatNumber(
                            periodFilter === "all" ? row.viewsTotal : row.views7d,
                          )}
                        </td>
                        <td>
                          <span className="hooks-table-badge hooks-table-badge-blue">
                            {row.trendingScore}
                          </span>
                        </td>
                        <td>
                          {row.displayPosition}
                        </td>
                        <td>
                          <span
                            className="hooks-table-badge hooks-table-badge-green"
                          >
                            {row.manualBoost ? "Manual" : "Active"}
                          </span>
                        </td>
                        <td>
                          <div className="hooks-table-actions">
                            <button
                              type="button"
                              onClick={() => openBoostEditor(row)}
                              title={`Edit boost for ${row.name}`}
                            >
                              <FaEdit aria-hidden="true" />
                            </button>
                            {row.manualBoostConfigured ? (
                              <button
                                type="button"
                                onClick={() => clearManualBoost(row)}
                                disabled={savingBoost}
                                title={`Clear manual boost for ${row.name}`}
                              >
                                <FaEllipsisH aria-hidden="true" />
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </CommonTable>
              </div>
              <div className="admin-reference-pagination trending-pagination">
                <span>
                  Showing{" "}
                  {visibleRows.length === 0
                    ? 0
                    : (currentPage - 1) * rowsPerPage + 1}
                  -{(currentPage - 1) * rowsPerPage + visibleRows.length} of{" "}
                  {sortedRows.length} records
                </span>
                <nav aria-label="Trending table pages">
                  <button
                    type="button"
                    aria-label="Previous page"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  >
                    {"<"}
                  </button>
                  {pageNumbers.map((page) => (
                    <button
                      key={page}
                      type="button"
                      className={page === currentPage ? "is-active" : ""}
                      aria-current={page === currentPage ? "page" : undefined}
                      onClick={() => setCurrentPage(page)}
                    >
                      {page}
                    </button>
                  ))}
                  {pageCount > pageNumbers[pageNumbers.length - 1] ? (
                    <>
                      <span aria-hidden="true">…</span>
                      <button
                        type="button"
                        className={pageCount === currentPage ? "is-active" : ""}
                        aria-current={pageCount === currentPage ? "page" : undefined}
                        onClick={() => setCurrentPage(pageCount)}
                      >
                        {pageCount}
                      </button>
                    </>
                  ) : null}
                  <button
                    type="button"
                    aria-label="Next page"
                    disabled={currentPage >= pageCount}
                    onClick={() =>
                      setCurrentPage((page) => Math.min(pageCount, page + 1))
                    }
                  >
                    {">"}
                  </button>
                </nav>
              </div>
            </section>
          </>
        ) : null}

        <section className="trending-secondary-overview">
          <div className="trending-summary-grid" aria-label="Trending summary">
            {summaryCards.map((card) => (
              <SummaryCard key={card.label} {...card} />
            ))}
          </div>

          <section className="trending-refresh-card">
            <div className="trending-refresh-schedule">
              <p>
                Automatic refresh · {refreshStatus?.schedule_timezone || "Asia/Kolkata"}
              </p>
              <p>
                Daily at {(refreshStatus?.schedule_times || ["06:00", "14:00", "22:00"]).join(", ")}
                {refreshStatus?.next_run_at
                  ? ` · next ${formatScheduleAt(refreshStatus.next_run_at)}`
                  : " · scheduler disabled"}
              </p>
            </div>
            <div className="trending-refresh-details">
              {refreshStatusError ? (
                <span className="trending-refresh-error">{refreshStatusError}</span>
              ) : (
                <>
                  <span>
                    Last successful refresh: {formatScheduleAt(refreshStatus?.last_success_at)}
                  </span>
                  {refreshStatus?.last_error ? (
                    <span className="trending-refresh-error">
                      Error: {refreshStatus.last_error}
                    </span>
                  ) : null}
                </>
              )}
              <button
                type="button"
                className="admin-action-button trending-refresh-button"
                onClick={fetchTrendingRows}
                disabled={loading}
              >
                {loading ? (
                  <FaSpinner aria-hidden="true" />
                ) : (
                  <FaCalendarAlt aria-hidden="true" />
                )}
                <span>Updated {formatUpdatedAt(updatedAt)}</span>
              </button>
            </div>
          </section>
        </section>

        <section className="trending-insights-grid">
          <section className="trending-insight-card trending-categories-card">
            <div className="trending-insight-heading">
              <div>
                <h3>
                  Top Trending Categories
                </h3>
                <p>
                  Distribution by 7-day views from live ranking rows
                </p>
              </div>
              <div className="trending-insight-count">
                {categoryBreakdown.length} groups
              </div>
            </div>

            <div className="trending-category-list">
              {categoryBreakdown.length ? (
                categoryBreakdown.map((item) => (
                  <div key={item.label} className="trending-category-row">
                    <div className="trending-category-row-heading">
                      <div>{item.label}</div>
                      <div>
                        <span>{item.value}</span>
                        <span>
                          <FaArrowUp aria-hidden="true" />
                          {item.delta}
                        </span>
                      </div>
                    </div>
                    <div className="trending-category-meter">
                      <div style={{ width: item.percent }} />
                    </div>
                  </div>
                ))
              ) : (
                <div className="trending-insight-empty">
                  No trending category data yet. Run a recompute to populate the live rankings.
                </div>
              )}
            </div>
          </section>

          <section className="trending-insight-card trending-health-card">
            <div className="trending-insight-heading">
              <div>
                <h3>
                  Trending Health
                </h3>
                <p>
                  Manual vs automatic ranking coverage
                </p>
              </div>
              <div className="trending-insight-count">
                {normalizedRows.length} products
              </div>
            </div>

            <div className="trending-health-list">
              {healthItems.map((item) => (
                <div key={item.label} className="trending-health-item">
                  <div>
                    <span>
                      <span className="trending-health-dot" />
                      {item.label}
                    </span>
                    <span>
                      {item.percent}
                    </span>
                  </div>
                  <p>{item.value} products</p>
                </div>
              ))}
            </div>

            <div className="trending-quick-actions">
              {QUICK_ACTIONS.map((action) => {
                const Icon = action.icon;
                const handleQuickAction = () => {
                  if (action.label === "Create Boost") openBoostEditor();
                };
                return (
                  <button
                    key={action.label}
                    type="button"
                    onClick={handleQuickAction}
                  >
                    <div>
                      <Icon  />
                      {action.label}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </section>

      {boostDraft ? (
        <div className="trending-boost-overlay">
          <div className="trending-boost-modal" role="dialog" aria-modal="true" aria-labelledby="trending-boost-title">
            <div className="trending-boost-header">
              <div>
                <h2 id="trending-boost-title">
                  Manual Trending Boost
                </h2>
                <p >
                  Save a server-side boost. The table refreshes from live API
                  data after saving.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBadgeDropdownOpen(false);
                  setBoostDraft(null);
                }}
                className="trending-boost-close"
                aria-label="Close boost editor"
              >
                <FaTimes aria-hidden="true" />
              </button>
            </div>

            <div className="trending-boost-form">
              {boostDraft.productName ? (
                <div className="trending-boost-selected-product">
                  <p>
                    Selected product
                  </p>
                  <p>
                    {boostDraft.productName}
                  </p>
                </div>
              ) : null}

              <label className="trending-boost-toggle">
                <input
                  type="checkbox"
                  checked={Boolean(boostDraft.manualBoost)}
                  onChange={(event) =>
                    setBoostDraft((previous) => ({
                      ...previous,
                      manualBoost: event.target.checked,
                    }))
                  }

                />
                <span >
                  Enable manual boost
                </span>
              </label>

              <div className="trending-boost-field-grid">
                <label >
                  <span >
                    Priority
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={boostDraft.manualPriority}
                    onChange={(event) =>
                      setBoostDraft((previous) => ({
                        ...previous,
                        manualPriority: event.target.value,
                      }))
                    }

                  />
                </label>

                <label >
                  <span >
                    Badge
                  </span>
                  <BadgeDropdown
                    value={boostDraft.manualBadgePreset || ""}
                    open={badgeDropdownOpen}
                    onToggle={() =>
                      setBadgeDropdownOpen((previous) => !previous)
                    }
                    onClose={() => setBadgeDropdownOpen(false)}
                    onSelect={(value) => {
                      setBoostDraft((previous) => {
                        return {
                          ...previous,
                          manualBadgePreset: value,
                          manualBadge:
                            value === CUSTOM_BADGE_VALUE
                              ? MANUAL_BADGE_OPTION_SET.has(previous.manualBadge)
                                ? ""
                                : previous.manualBadge
                              : value,
                        };
                      });
                      setBadgeDropdownOpen(false);
                    }}
                  />
                  {boostDraft.manualBadgePreset === CUSTOM_BADGE_VALUE ? (
                    <input
                      type="text"
                      value={boostDraft.manualBadge}
                      onChange={(event) =>
                        setBoostDraft((previous) => ({
                          ...previous,
                          manualBadge: event.target.value,
                        }))
                      }

                      placeholder="Example: Partner Pick"
                    />
                  ) : null}
                </label>
              </div>

              {boostDraft.manualBoost ? (
                <>
                  <div className="trending-boost-field-grid">
                    <label>
                      <span >
                        Starts at
                      </span>
                      <input
                        type="datetime-local"
                        required
                        value={boostDraft.manualStartsAt}
                        onChange={(event) =>
                          setBoostDraft((previous) => ({
                            ...previous,
                            manualStartsAt: event.target.value,
                          }))
                        }

                      />
                    </label>
                    <label>
                      <span >
                        Ends at
                      </span>
                      <input
                        type="datetime-local"
                        required
                        value={boostDraft.manualEndsAt}
                        onChange={(event) =>
                          setBoostDraft((previous) => ({
                            ...previous,
                            manualEndsAt: event.target.value,
                          }))
                        }

                      />
                    </label>
                  </div>
                  <label className="trending-boost-reason">
                    <span >
                      Reason
                    </span>
                    <textarea
                      required
                      maxLength={240}
                      rows={3}
                      value={boostDraft.manualReason}
                      onChange={(event) =>
                        setBoostDraft((previous) => ({
                          ...previous,
                          manualReason: event.target.value,
                        }))
                      }

                      placeholder="Why should this product receive an editorial boost?"
                    />
                    <span >
                      {String(boostDraft.manualReason || "").length}/240
                    </span>
                  </label>
                </>
              ) : null}
            </div>

            <div className="trending-boost-actions">
              <button
                type="button"
                onClick={() => {
                  setBadgeDropdownOpen(false);
                  setBoostDraft(null);
                }}
                className="admin-action-button"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveBoostDraft}
                disabled={savingBoost}
                className="admin-action-button is-primary"
              >
                {savingBoost ? <FaSpinner aria-hidden="true" /> : <FaRocket aria-hidden="true" />}
                Save Boost
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
    </div>
  );
};

export default TrendingManager;
