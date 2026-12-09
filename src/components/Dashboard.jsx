import React, { useCallback, useEffect, useMemo, useState } from "react";
import Cookies from "js-cookie";
import { useNavigate } from "react-router-dom";
import {
  FaArrowRight,
  FaCalendarAlt,
  FaCheckCircle,
  FaChevronDown,
  FaDownload,
  FaPenNib,
  FaShoppingBag,
  FaSpinner,
  FaSyncAlt,
} from "react-icons/fa";
import { buildUrl, getAuthToken } from "../api";
import { getCurrentPermissions, hasAnyPermissions } from "../utils/access";
import "./Dashboard.css";

const parseNumber = (value, fallback = 0) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
};

const parseCount = (value) => Math.max(0, Math.round(parseNumber(value)));

const formatNumber = (value) =>
  Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(
    parseNumber(value),
  );

const normalizeText = (...values) => {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) {
      return String(value).trim();
    }
  }
  return "";
};

const toDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const getInitials = (name) =>
  String(name || "Admin")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");

const formatTimeAgo = (value) => {
  const date = toDate(value);
  if (!date) return "Recently";
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
};

const getRows = (payload, keys = []) => {
  if (Array.isArray(payload)) return payload;
  for (const key of keys) {
    if (Array.isArray(payload?.[key])) return payload[key];
  }
  return [];
};

const requestJson = async (path, { auth = false } = {}) => {
  const token = getAuthToken();
  const response = await fetch(buildUrl(path), {
    headers:
      auth && token
        ? {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          }
        : undefined,
  });
  if (!response.ok) throw new Error(`${path} failed with ${response.status}`);
  return response.json();
};

const SummaryCard = ({ title, value, helper, icon: Icon, tint }) => (
  <article className="dashboard-stat-card">
    <div className={`dashboard-stat-icon ${tint}`}>
      <Icon aria-hidden="true" />
    </div>
    <div className="dashboard-stat-copy">
      <p className="dashboard-stat-title">{title}</p>
      <strong className="dashboard-stat-value">{value}</strong>
      <span className="dashboard-stat-helper">{helper}</span>
    </div>
  </article>
);

const SectionCard = ({ className = "", children }) => (
  <section className={`dashboard-card ${className}`}>{children}</section>
);

const Dashboard = () => {
  const navigate = useNavigate();
  const currentPermissions = useMemo(() => getCurrentPermissions(), []);
  const [payloads, setPayloads] = useState({
    publishStatus: [],
    recentActivity: [],
    launchDevices: [],
    categories: [],
  });
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [errors, setErrors] = useState([]);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setErrors([]);
    const endpoints = [
      ["publishStatus", "/api/reports/publish-status", true, ["publish_by_type"]],
      [
        "recentActivity",
        "/api/reports/recent-publish-activity",
        true,
        ["recent_publish_activity"],
      ],
      ["launchDevices", "/api/reports/launch-timing", true, ["devices"]],
      ["categories", "/api/reports/products-by-category", true, ["totals"]],
    ];

    const settled = await Promise.allSettled(
      endpoints.map(async ([key, path, auth, rowKeys]) => {
        const payload = await requestJson(path, { auth });
        return [key, getRows(payload, rowKeys), payload];
      }),
    );

    const nextPayloads = {
      publishStatus: [],
      recentActivity: [],
      launchDevices: [],
      categories: [],
    };
    const nextErrors = [];
    let latestUpdatedAt = new Date().toISOString();

    settled.forEach((result, index) => {
      const [, path] = endpoints[index];
      if (result.status === "fulfilled") {
        const [key, rows, payload] = result.value;
        nextPayloads[key] = rows;
        latestUpdatedAt =
          payload?.updated_at ||
          payload?.generated_at ||
          payload?.calculated_at ||
          latestUpdatedAt;
      } else {
        nextErrors.push(`${path}: ${result.reason?.message || "failed"}`);
      }
    });

    setPayloads(nextPayloads);
    setErrors(nextErrors);
    setLastUpdated(latestUpdatedAt);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const dashboard = useMemo(() => {
    const publishTotals = payloads.publishStatus.reduce(
      (totals, row) => {
        totals.total += parseCount(row.total);
        totals.published += parseCount(row.published);
        totals.drafts += parseCount(row.drafts);
        return totals;
      },
      { total: 0, published: 0, drafts: 0 },
    );

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const upcomingLaunches = payloads.launchDevices
      .filter((device) => {
        const launchDate = toDate(device.launch_date);
        if (!launchDate) return false;
        launchDate.setHours(0, 0, 0, 0);
        return launchDate >= today;
      })
      .sort((left, right) => toDate(left.launch_date) - toDate(right.launch_date));

    const chartDays = Array.from({ length: 30 }, (_, index) => {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - (29 - index));
      return date;
    });
    const dayKeys = chartDays.map((date) =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`,
    );
    const chartLabels = chartDays.map((date) =>
      date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
    );
    const publishedSeries = dayKeys.map(
      (key) =>
        payloads.recentActivity.filter((item) => {
          const date = toDate(item.updated_at);
          const dateKey = date
            ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
            : "";
          return item.is_published && dateKey === key;
        }).length,
    );
    const draftSeries = dayKeys.map(
      (key) =>
        payloads.recentActivity.filter((item) => {
          const date = toDate(item.updated_at);
          const dateKey = date
            ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
            : "";
          return !item.is_published && dateKey === key;
        }).length,
    );

    const categoryRows = payloads.categories.length
      ? payloads.categories
      : payloads.publishStatus;
    const categoryDefinitions = [
      { label: "Smartphones", matches: ["smartphone", "mobile", "phone"] },
      { label: "Laptops", matches: ["laptop", "notebook"] },
      { label: "TVs", matches: ["tv", "television"] },
      { label: "Cameras", matches: ["camera"] },
      { label: "Audio", matches: ["audio", "headphone", "speaker"] },
    ];
    const categories = categoryDefinitions.map((category) => {
      const row = categoryRows.find((item) => {
        const type = normalizeText(item.product_type, item.category, item.name).toLowerCase();
        return category.matches.some((match) => type.includes(match));
      });
      return { label: category.label, value: parseCount(row?.count ?? row?.total) };
    });

    const recentActivity = payloads.recentActivity.slice(0, 5).map((item, index) => ({
      key: `${item.product_id || item.product_name || "product"}-${item.updated_at || index}`,
      user: normalizeText(item.user_name, item.email, "Admin"),
      detail: `${item.is_published ? "Published" : "Saved draft"} ${normalizeText(item.product_name, "a product")}`,
      time: formatTimeAgo(item.updated_at),
    }));

    return {
      publishTotals,
      upcomingLaunches,
      chartLabels,
      publishedSeries,
      draftSeries,
      categories,
      recentActivity,
    };
  }, [payloads]);

  const canUse = useCallback(
    (permissions) => hasAnyPermissions(permissions, currentPermissions),
    [currentPermissions],
  );

  const quickActions = useMemo(
    () =>
      [
        {
          label: "Add a smartphone",
          path: "/products/smartphones/create",
          permissions: ["products.create", "products.*"],
        },
        {
          label: "Create a news article",
          path: "/content/news-articles",
          permissions: ["content.news.view", "content.news.create", "content.news.*"],
        },
        {
          label: "Import product data",
          path: "/products/smartphones/inventory",
          permissions: ["products.import", "products.view", "products.*"],
        },
        {
          label: "Review pending drafts",
          path: "/reports/productpublishstatus",
          permissions: ["reports.view", "reports.export"],
        },
      ].filter((action) => canUse(action.permissions)),
    [canUse],
  );

  const downloadOverview = () => {
    const lines = [
      ["Metric", "Value"],
      ["Total products", dashboard.publishTotals.total],
      ["Published", dashboard.publishTotals.published],
      ["Drafts", dashboard.publishTotals.drafts],
      ["Upcoming launches", dashboard.upcomingLaunches.length],
      ...dashboard.categories.map((category) => [category.label, category.value]),
    ];
    const csv = lines
      .map((line) =>
        line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "platform-overview.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const maxCategory = Math.max(...dashboard.categories.map((item) => item.value), 1);

  return (
    <div className="dashboard-page">
      <header className="dashboard-heading-row">
        <div className="dashboard-heading-copy">
          <p className="dashboard-eyebrow">Admin / Dashboard</p>
          <h1>Platform overview</h1>
          <p className="dashboard-subtitle">
            A clear view of catalogue health, publishing activity and recent operations.
          </p>
          {errors.length > 0 && (
            <p className="dashboard-error-note" role="status">
              Some dashboard data could not be loaded. Refresh to try again.
            </p>
          )}
        </div>
        <div className="dashboard-heading-actions">
          <span className="dashboard-range-chip">Last 30 days <FaChevronDown aria-hidden="true" /></span>
          <button className="dashboard-primary-button" type="button" onClick={downloadOverview}>
            <FaDownload aria-hidden="true" /> Download overview
          </button>
        </div>
      </header>

      <section className="dashboard-stats-grid" aria-label="Catalogue summary">
        <SummaryCard
          title="Total products"
          value={formatNumber(dashboard.publishTotals.total)}
          helper="Across the catalogue"
          icon={FaShoppingBag}
          tint="dashboard-tint-blue"
        />
        <SummaryCard
          title="Published"
          value={formatNumber(dashboard.publishTotals.published)}
          helper="Live on the platform"
          icon={FaCheckCircle}
          tint="dashboard-tint-green"
        />
        <SummaryCard
          title="Drafts"
          value={formatNumber(dashboard.publishTotals.drafts)}
          helper="Awaiting publication"
          icon={FaPenNib}
          tint="dashboard-tint-orange"
        />
        <SummaryCard
          title="Upcoming"
          value={formatNumber(dashboard.upcomingLaunches.length)}
          helper="Scheduled launches"
          icon={FaCalendarAlt}
          tint="dashboard-tint-purple"
        />
      </section>

      <section className="dashboard-main-grid">
        <SectionCard className="dashboard-chart-card">
          <div className="dashboard-card-heading">
            <div>
              <h2>Product publishing trend</h2>
              <p>Published listings and drafts over the last 30 days</p>
            </div>
            <span className="dashboard-card-chip">Last 30 days <FaChevronDown aria-hidden="true" /></span>
          </div>
          <PublishingChart
            labels={dashboard.chartLabels}
            published={dashboard.publishedSeries}
            drafts={dashboard.draftSeries}
          />
        </SectionCard>

        <SectionCard className="dashboard-quick-card">
          <div className="dashboard-card-heading">
            <div><h2>Quick actions</h2></div>
          </div>
          <div className="dashboard-action-list">
            {quickActions.length ? quickActions.map((action) => {
              return (
                <button
                  className="dashboard-action-row"
                  key={action.label}
                  type="button"
                  onClick={() => navigate(action.path)}
                >
                  <span className="dashboard-action-plus">+</span>
                  <span>{action.label}</span>
                  <FaArrowRight className="dashboard-action-arrow" aria-hidden="true" />
                </button>
              );
            }) : <p className="dashboard-empty">No quick actions are available for this account.</p>}
          </div>
        </SectionCard>
      </section>

      <section className="dashboard-lower-grid">
        <SectionCard className="dashboard-category-card">
          <div className="dashboard-card-heading">
            <div><h2>Catalogue by category</h2></div>
            <span className="dashboard-muted-chip">By category</span>
          </div>
          <div className="dashboard-category-list">
            {dashboard.categories.map((category) => (
              <div className="dashboard-category-row" key={category.label}>
                <span className="dashboard-category-name">{category.label}</span>
                <div className="dashboard-category-track" aria-label={`${category.label}: ${category.value}`}>
                  <span style={{ width: `${(category.value / maxCategory) * 100}%` }} />
                </div>
                <strong>{formatNumber(category.value)}</strong>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard className="dashboard-activity-card">
          <div className="dashboard-card-heading">
            <div><h2>Recent admin activity</h2></div>
            <button
              className="dashboard-muted-chip dashboard-view-button"
              type="button"
              onClick={() => navigate("/reports/recentactivity")}
            >
              View all
            </button>
          </div>
          <div className="dashboard-activity-list">
            {dashboard.recentActivity.length ? dashboard.recentActivity.map((activity) => (
              <div className="dashboard-activity-row" key={activity.key}>
                <span className="dashboard-avatar" aria-hidden="true">{getInitials(activity.user)}</span>
                <div className="dashboard-activity-copy">
                  <strong>{activity.user}</strong>
                  <span>{activity.detail}</span>
                </div>
                <time>{activity.time}</time>
              </div>
            )) : (
              <p className="dashboard-empty">
                {loading ? "Loading recent activity..." : "No recent publishing activity yet."}
              </p>
            )}
          </div>
        </SectionCard>
      </section>

      <div className="dashboard-footer-status" aria-live="polite">
        {loading ? <FaSpinner className="dashboard-spinning" aria-hidden="true" /> : <FaSyncAlt aria-hidden="true" />}
        <span>{lastUpdated ? `Updated ${formatTimeAgo(lastUpdated)}` : "Loading dashboard data"}</span>
        <button type="button" onClick={fetchDashboard} disabled={loading}>
          Refresh
        </button>
      </div>
    </div>
  );
};

const PublishingChart = ({ labels, published, drafts }) => {
  const width = 840;
  const height = 240;
  const padding = { top: 16, right: 6, bottom: 10, left: 6 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const maxValue = Math.max(...published, ...drafts, 1);
  const xAt = (index) => padding.left + (chartWidth * index) / Math.max(labels.length - 1, 1);
  const yAt = (value) => padding.top + chartHeight - (parseNumber(value) / maxValue) * chartHeight;
  const line = (values) => values.map((value, index) => `${index ? "L" : "M"} ${xAt(index)} ${yAt(value)}`).join(" ");
  const publishedLine = line(published);
  const areaPath = `${publishedLine} L ${xAt(published.length - 1)} ${height} L ${xAt(0)} ${height} Z`;

  return (
    <div className="dashboard-chart-wrap">
      <svg className="dashboard-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Published product activity over the last 30 days">
        <defs>
          <linearGradient id="dashboard-published-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#2563eb" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#2563eb" stopOpacity="0.015" />
          </linearGradient>
        </defs>
        {[0.2, 0.4, 0.6, 0.8].map((ratio) => (
          <line key={ratio} x1="0" x2={width} y1={padding.top + chartHeight * ratio} y2={padding.top + chartHeight * ratio} className="dashboard-chart-gridline" />
        ))}
        <path d={areaPath} fill="url(#dashboard-published-fill)" />
        <path d={publishedLine} className="dashboard-chart-published" />
        {drafts.some((value) => value > 0) && <path d={line(drafts)} className="dashboard-chart-drafts" />}
      </svg>
      <div className="dashboard-chart-legend">
        <span><i className="dashboard-legend-published" />Published</span>
        <span><i className="dashboard-legend-draft" />Draft</span>
        <span className="dashboard-chart-date">{labels[0]} <span>-</span> {labels[labels.length - 1]}</span>
      </div>
    </div>
  );
};

export default Dashboard;
