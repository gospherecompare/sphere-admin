import CommonTable from "../Ui/CommonTable";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaCheckCircle,
  FaChevronLeft,
  FaChevronRight,
  FaChartLine,
  FaDownload,
  FaExclamationCircle,
  FaExternalLinkAlt,
  FaCube,
  FaLink,
  FaSearch,
  FaSpinner,
  FaSyncAlt,
  FaUsers,
} from "react-icons/fa";
import { buildUrl, getAuthToken } from "../../api";
import AdminWorkspaceTabs from "../Ui/AdminWorkspaceTabs";
import "./CompareAnalytics.css";

const SITE_ORIGIN = "https://tryhook.shop";
const RETENTION_DAYS = 548;
const PAGE_SIZE = 5;
const getPageNumbers = (currentPage, totalPages) => {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  if (currentPage <= 3) return [1, 2, 3, "...", totalPages];
  if (currentPage >= totalPages - 2) {
    return [1, "...", totalPages - 2, totalPages - 1, totalPages];
  }
  return [1, "...", currentPage, currentPage + 1, "...", totalPages];
};

const csvValue = (value) => {
  const text = String(value ?? "");
  const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
};

const toNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const formatNumber = (value) =>
  toNumber(value).toLocaleString("en-IN", { maximumFractionDigits: 0 });

const formatType = (value) => {
  const type = String(value || "Other").trim().toLowerCase().replace(/_/g, "-");
  const labels = {
    smartphone: "Smartphones",
    laptop: "Laptops",
    tv: "TVs",
    "home-appliance": "Home Appliances",
    networking: "Networking",
    accessories: "Accessories",
  };
  return (
    labels[type] ||
    type
      .split(/[\s-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ")
  );
};

const formatDatePart = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const formatTimePart = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const DateTimeStack = ({ value }) => {
  const date = formatDatePart(value);
  const time = formatTimePart(value);

  if (date === "-") return <span>-</span>;

  return (
    <span className="hooks-table-datetime">
      <span>{date}</span>
      {time ? <span className="hooks-table-datetime-time">{time}</span> : null}
    </span>
  );
};

const normalizeText = (value) =>
  String(value || "")
    .replace(/\s+/g, " ")
    .trim();

const normalizeProduct = (product = {}) => {
  const productId = Number(product.product_id ?? product.id);
  return {
    product_id: Number.isInteger(productId) ? productId : null,
    product_name: normalizeText(product.product_name || product.name || "Device"),
    product_type: normalizeText(product.product_type || "unknown").toLowerCase(),
    brand_name: normalizeText(product.brand_name || product.brand || ""),
    image_url: product.image_url || product.image || "",
    best_price: toNumber(product.best_price ?? product.price, null),
    launch_date: product.launch_date || null,
    detail_path: product.detail_path || "",
  };
};

const normalizeCompareRow = (row = {}) => {
  const products = (Array.isArray(row.products) ? row.products : [])
    .map(normalizeProduct)
    .filter((product) => product.product_id);
  const productIds = Array.isArray(row.product_ids)
    ? row.product_ids.map(Number).filter((value) => Number.isInteger(value))
    : products.map((product) => product.product_id);
  const groupKey =
    row.group_key ||
    productIds
      .slice()
      .sort((left, right) => left - right)
      .join("-");
  const productTypes = Array.from(
    new Set(products.map((product) => product.product_type).filter(Boolean)),
  );

  return {
    groupKey,
    productIds,
    products,
    productCount: toNumber(row.product_count ?? products.length),
    compareCount: toNumber(row.compare_count_180d ?? row.compare_count),
    uniqueUsers: toNumber(row.unique_users_180d ?? row.unique_users),
    firstComparedAt: row.first_compared_at || null,
    lastComparedAt: row.last_compared_at || null,
    aliveDate: row.alive_date || row.alive_at || row.last_compared_at || null,
    deadDate: row.dead_date || row.dead_at || null,
    launchDate: row.latest_launch_date || row.launch_date || null,
    oldestLaunchDate: row.oldest_launch_date || null,
    isAlive: Boolean(row.is_alive),
    comparePageId: row.compare_page_id || row.comparePageId || null,
    routePath: normalizeText(row.route_path || row.routePath),
    title: normalizeText(row.title || "User compare group"),
    status: normalizeText(row.status || "not_created").toLowerCase(),
    source: normalizeText(row.source || "user_compare").toLowerCase(),
    canCreatePage: Boolean(row.can_create_page || row.canCreatePage),
    productTypes,
    productTypeLabel: productTypes.length
      ? productTypes.map(formatType).join(", ")
      : "Unknown",
  };
};

const UserCompareManager = () => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionKey, setActionKey] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [days, setDays] = useState(30);
  const [page, setPage] = useState(1);

  const authHeaders = useCallback(() => {
    const token = getAuthToken();
    return {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }, []);

  const loadRows = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError("");

      try {
        const response = await fetch(
          buildUrl(`/api/admin/user-compares?days=${days}&limit=500`),
          { headers: authHeaders() },
        );
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data?.message || `HTTP ${response.status}`);
        }

        const nextRows = Array.isArray(data?.user_compares)
          ? data.user_compares.map(normalizeCompareRow)
          : [];
        setRows(nextRows);
      } catch (err) {
        setError(err?.message || "Failed to load user compares");
        setRows([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [authHeaders, days],
  );

  useEffect(() => {
    loadRows();
  }, [loadRows]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows
      .filter((row) => {
        if (typeFilter !== "all" && !row.productTypes.includes(typeFilter)) {
          return false;
        }
        if (!query) return true;
        const productNames = row.products
          .map((product) => product.product_name)
          .join(" ");
        return `${row.title} ${row.routePath} ${row.productTypeLabel} ${productNames}`
          .toLowerCase()
          .includes(query);
      })
      .sort((left, right) => {
        const countDiff = right.compareCount - left.compareCount;
        if (countDiff !== 0) return countDiff;
        return (
          new Date(right.lastComparedAt || 0).getTime() -
          new Date(left.lastComparedAt || 0).getTime()
        );
      });
  }, [rows, search, typeFilter]);

  const availableTypes = useMemo(
    () =>
      Array.from(new Set(rows.flatMap((row) => row.productTypes)))
        .filter(Boolean)
        .sort(),
    [rows],
  );

  const summary = useMemo(() => {
    const totalCompares = rows.reduce((sum, row) => sum + row.compareCount, 0);
    const totalUniqueUsers = rows.reduce((sum, row) => sum + row.uniqueUsers, 0);
    const averageProducts = rows.length
      ? rows.reduce((sum, row) => sum + row.productCount, 0) / rows.length
      : null;

    return { totalCompares, totalUniqueUsers, averageProducts };
  }, [rows]);

  const categoryStats = useMemo(() => {
    const grouped = new Map();
    rows.forEach((row) => {
      const category = row.productTypeLabel || "Other";
      const current = grouped.get(category) || { compares: 0, sets: 0 };
      current.compares += row.compareCount;
      current.sets += 1;
      grouped.set(category, current);
    });

    return [...grouped.entries()]
      .map(([category, values]) => ({ category, ...values }))
      .sort((left, right) => right.compares - left.compares);
  }, [rows]);

  const chartRows = useMemo(
    () => [...filteredRows].sort((left, right) => right.compareCount - left.compareCount).slice(0, 12),
    [filteredRows],
  );
  const chartGeometry = useMemo(() => {
    const width = 720;
    const height = 152;
    if (!chartRows.length) return { points: [], line: "", area: "", max: 0 };

    const max = Math.max(1, ...chartRows.map((row) => row.compareCount));
    const points = chartRows.map((row, index) => ({
      key: row.groupKey,
      x: chartRows.length === 1 ? width / 2 : (index / (chartRows.length - 1)) * width,
      y: height - (row.compareCount / max) * (height - 18) - 9,
      title: row.title,
      compares: row.compareCount,
    }));
    const line = points.map((point) => `${point.x},${point.y}`).join(" ");
    return { points, line, area: `0,${height} ${line} ${width},${height}`, max };
  }, [chartRows]);
  const maxCategoryCompares = Math.max(
    1,
    ...categoryStats.map((item) => item.compares),
  );
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  useEffect(() => {
    setPage(1);
  }, [search, typeFilter, days]);

  const saveComparePage = useCallback(
    async (row) => {
      if (!row.comparePageId && !row.canCreatePage) {
        setError("This compare set cannot create a dynamic page yet.");
        return;
      }

      const nowIso = new Date().toISOString();
      setActionKey(row.groupKey);
      setError("");
      setNotice("");

      try {
        const endpoint = row.comparePageId
          ? `/api/admin/compare-pages/${row.comparePageId}`
          : "/api/admin/compare-pages";
        const response = await fetch(buildUrl(endpoint), {
          method: row.comparePageId ? "PUT" : "POST",
          headers: authHeaders(),
          body: JSON.stringify({
            items: row.products,
            product_ids: row.productIds,
            status: "published",
            source: "manual",
            generation_reason: "User Compare Manager",
            manual_compare_count: row.compareCount,
            last_compared_at: nowIso,
          }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data?.message || `HTTP ${response.status}`);
        }

        setNotice(
          row.comparePageId
            ? "Compare page refreshed and kept alive."
            : "Compare page created from user compare data.",
        );
        await loadRows({ silent: true });
      } catch (err) {
        setError(err?.message || "Failed to save compare page");
      } finally {
        setActionKey("");
      }
    },
    [authHeaders, loadRows],
  );

  const pageNumbers = getPageNumbers(currentPage, totalPages);
  const exportReport = () => {
    const records = [
      [
        "Comparison",
        "Category",
        "Products",
        "Comparisons",
        "Unique users by set",
        "Updated",
      ],
      ...filteredRows.map((row) => [
        row.products.map((product) => product.product_name).join(" vs "),
        row.productTypeLabel,
        row.productCount,
        row.compareCount,
        row.uniqueUsers,
        row.lastComparedAt || "",
      ]),
    ];
    const csv = records
      .map((record) => record.map(csvValue).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "compare-analytics.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <main className="compare-analytics">
      <header className="compare-analytics__header">
        <div>
          <h1>Compare analytics</h1>
          <p>Track popular product comparisons and engagement across the selected period.</p>
        </div>
        <div className="compare-analytics__header-actions">
          <button
            type="button"
            className="compare-analytics__button"
            onClick={exportReport}
            disabled={!filteredRows.length}
          >
            <FaDownload aria-hidden="true" />
            Export report
          </button>
          <Link
            to="/settings/compare-pages"
            className="compare-analytics__button"
          >
            <FaLink aria-hidden="true" />
            Compare pages
          </Link>
          <button
            type="button"
            className="compare-analytics__button"
            onClick={() => loadRows({ silent: true })}
            disabled={refreshing}
          >
            <FaSyncAlt
              className={refreshing ? "compare-analytics__spin" : ""}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>
      </header>

      <AdminWorkspaceTabs group="reports" />

      <section className="compare-analytics__metrics" aria-label="Comparison summary">
        <article className="compare-analytics__metric">
          <span className="compare-analytics__metric-icon is-blue">
            <FaChartLine aria-hidden="true" />
          </span>
          <div>
            <strong>{formatNumber(summary.totalCompares)}</strong>
            <span>Comparisons</span>
          </div>
          <small>Last {days} days</small>
        </article>
        <article className="compare-analytics__metric">
          <span className="compare-analytics__metric-icon is-green">
            <FaUsers aria-hidden="true" />
          </span>
          <div>
            <strong>{formatNumber(summary.totalUniqueUsers)}</strong>
            <span>Unique users across sets</span>
          </div>
          <small>Per-set totals</small>
        </article>
        <article className="compare-analytics__metric">
          <span className="compare-analytics__metric-icon is-amber">
            <FaCube aria-hidden="true" />
          </span>
          <div>
            <strong>
              {summary.averageProducts === null
                ? "-"
                : summary.averageProducts.toFixed(1)}
            </strong>
            <span>Products per compare set</span>
          </div>
          <small>{formatNumber(rows.length)} sets</small>
        </article>
      </section>

      {notice ? (
        <div className="compare-analytics__notice" role="status">
          <FaCheckCircle aria-hidden="true" />
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="compare-analytics__error" role="alert">
          <FaExclamationCircle aria-hidden="true" />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => loadRows({ silent: true })}
            disabled={refreshing}
          >
            Try again
          </button>
        </div>
      ) : null}

      <section className="compare-analytics__charts">
        <article className="compare-analytics__panel compare-analytics__activity">
          <div className="compare-analytics__panel-heading">
            <div>
              <h2>Comparison activity</h2>
              <p>Compare counts by set · last {days} days</p>
            </div>
            <span className="compare-analytics__tag">Last {days} days</span>
          </div>
          {loading && !rows.length ? (
            <div className="compare-analytics__empty" role="status">
              <FaSpinner className="compare-analytics__spin" aria-hidden="true" />
              Loading comparison data…
            </div>
          ) : chartGeometry.points.length === 0 ? (
            <div className="compare-analytics__empty">
              No comparison activity is available for this period.
            </div>
          ) : (
            <div className="compare-analytics__chart">
              <div className="compare-analytics__chart-plot">
                <svg
                  viewBox="0 0 720 152"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="Comparison counts across the most compared sets"
                >
                  <defs>
                    <linearGradient
                      id="compare-analytics-fill"
                      x1="0"
                      x2="0"
                      y1="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#3474ff" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#3474ff" stopOpacity="0.015" />
                    </linearGradient>
                  </defs>
                  {[8, 54, 100, 146].map((y) => (
                    <line key={y} x1="0" y1={y} x2="720" y2={y} />
                  ))}
                  <polygon points={chartGeometry.area} />
                  <polyline points={chartGeometry.line} />
                  {chartGeometry.points.map((point) => (
                    <circle key={point.key} cx={point.x} cy={point.y} r="3.5">
                      <title>{`${point.title}: ${formatNumber(point.compares)} compares`}</title>
                    </circle>
                  ))}
                </svg>
                <span className="compare-analytics__scale is-top">
                  {formatNumber(chartGeometry.max)}
                </span>
                <span className="compare-analytics__scale is-bottom">0</span>
              </div>
              <div className="compare-analytics__chart-labels">
                <span>Most compared set</span>
                <span>Top {chartGeometry.points.length} sets</span>
              </div>
            </div>
          )}
          <div className="compare-analytics__legend">
            <i aria-hidden="true" />
            Comparisons within the selected period
            <span>Grouped by set, not a daily history</span>
          </div>
        </article>

        <article className="compare-analytics__panel compare-analytics__category">
          <div className="compare-analytics__panel-heading">
            <div>
              <h2>Most compared categories</h2>
              <p>Comparison activity grouped by product type</p>
            </div>
            <span className="compare-analytics__tag">By category</span>
          </div>
          {categoryStats.length ? (
            <div className="compare-analytics__category-list">
              {categoryStats.slice(0, 5).map((item) => (
                <div className="compare-analytics__category-row" key={item.category}>
                  <span>{item.category}</span>
                  <div className="compare-analytics__bar-track">
                    <i
                      style={{
                        width: `${(item.compares / maxCategoryCompares) * 100}%`,
                      }}
                    />
                  </div>
                  <strong>{formatNumber(item.compares)}</strong>
                </div>
              ))}
            </div>
          ) : (
            <div className="compare-analytics__empty compare-analytics__empty--small">
              No category activity is available.
            </div>
          )}
        </article>
      </section>

      <section className="compare-analytics__results">
        <div className="compare-analytics__filters">
          <label className="compare-analytics__search">
            <FaSearch aria-hidden="true" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search comparisons…"
              aria-label="Search comparisons"
            />
          </label>
          <label>
            <span className="compare-analytics__sr-only">Date range</span>
            <select
              value={days}
              onChange={(event) => setDays(Number(event.target.value))}
            >
              <option value="30">Date range: Last 30 days</option>
              <option value="90">Date range: Last 90 days</option>
              <option value="180">Date range: Last 180 days</option>
              <option value={RETENTION_DAYS}>Date range: Last 548 days</option>
            </select>
          </label>
          <label>
            <span className="compare-analytics__sr-only">Category</span>
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
            >
              <option value="all">Category: All</option>
              {availableTypes.map((type) => (
                <option key={type} value={type}>
                  Category: {formatType(type)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="compare-analytics__table-card">
          <div className="compare-analytics__table-heading">
            <div>
              <h2>Top comparisons</h2>
              <p>Comparison sets ranked by activity in the selected window</p>
            </div>
            <span>{formatNumber(filteredRows.length)} sets</span>
          </div>
          <div className="compare-analytics__table-scroll">
            <CommonTable className="hooks-table-compact">
              <thead>
                <tr>
                  <th scope="col">Comparison</th>
                  <th scope="col">Category</th>
                  <th scope="col">Compares</th>
                  <th scope="col">Unique users</th>
                  <th scope="col">Updated</th>
                  <th scope="col">Page</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => {
                  const actionDisabled =
                    actionKey === row.groupKey ||
                    (!row.comparePageId && !row.canCreatePage);
                  const actionLabel = row.comparePageId
                    ? row.status === "published"
                      ? "Refresh alive"
                      : "Make live"
                    : row.canCreatePage
                      ? "Create page"
                      : "No page";
                  return (
                    <tr key={row.groupKey}>
                      <td>
                        <div className="hooks-table-compare-summary">
                          <strong>
                            {row.products
                              .map((product) => product.product_name)
                              .join(" vs ") || row.title}
                          </strong>
                          <small>{row.productCount} products</small>
                          <small className="hooks-table-compare-mobile-meta">
                            {formatNumber(row.compareCount)} compares ·{" "}
                            {formatNumber(row.uniqueUsers)} users
                          </small>
                          <small className="hooks-table-compare-mobile-meta">
                            Updated {formatDatePart(row.lastComparedAt)}
                          </small>
                        </div>
                        <div className="hooks-table-compare-mobile-actions">
                          {row.routePath ? (
                            <a
                              href={`${SITE_ORIGIN}${row.routePath}`}
                              target="_blank"
                              rel="noreferrer"
                              className="hooks-table-compare-open"
                              aria-label={`Open comparison page for ${row.title}`}
                            >
                              <FaExternalLinkAlt aria-hidden="true" />
                            </a>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => saveComparePage(row)}
                            disabled={actionDisabled}
                            className="hooks-table-compare-action"
                          >
                            {actionKey === row.groupKey ? (
                              <FaSpinner
                                className="hooks-table-compare-spin"
                                aria-hidden="true"
                              />
                            ) : null}
                            {actionLabel}
                          </button>
                        </div>
                      </td>
                      <td>{row.productTypeLabel}</td>
                      <td>{formatNumber(row.compareCount)}</td>
                      <td>{formatNumber(row.uniqueUsers)}</td>
                      <td><DateTimeStack value={row.lastComparedAt} /></td>
                      <td>
                        <div className="hooks-table-compare-actions">
                          {row.routePath ? (
                            <a
                              href={`${SITE_ORIGIN}${row.routePath}`}
                              target="_blank"
                              rel="noreferrer"
                              className="hooks-table-compare-open"
                              aria-label={`Open comparison page for ${row.title}`}
                            >
                              <FaExternalLinkAlt aria-hidden="true" />
                            </a>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => saveComparePage(row)}
                            disabled={actionDisabled}
                            className="hooks-table-compare-action"
                          >
                            {actionKey === row.groupKey ? (
                              <FaSpinner
                                className="hooks-table-compare-spin"
                                aria-hidden="true"
                              />
                            ) : null}
                            {actionLabel}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!loading && pageRows.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="hooks-table-empty">
                      {error
                        ? "Comparison data could not be loaded."
                        : "No comparisons match the selected filters."}
                    </td>
                  </tr>
                ) : null}
                {loading && rows.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="hooks-table-empty">
                      Loading comparison data…
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </CommonTable>
          </div>
          <footer className="compare-analytics__table-footer">
            <span>
              Showing {filteredRows.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–
              {Math.min(currentPage * PAGE_SIZE, filteredRows.length)} of{" "}
              {filteredRows.length} sets
            </span>
            <div className="compare-analytics__pagination">
              <button
                type="button"
                aria-label="Previous page"
                disabled={currentPage === 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                <FaChevronLeft aria-hidden="true" />
              </button>
              {pageNumbers.map((item, index) =>
                item === "..." ? (
                  <span key={`gap-${index}`} aria-hidden="true">…</span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    className={currentPage === item ? "is-current" : ""}
                    aria-current={currentPage === item ? "page" : undefined}
                    onClick={() => setPage(item)}
                  >
                    {item}
                  </button>
                ),
              )}
              <button
                type="button"
                aria-label="Next page"
                disabled={currentPage === totalPages}
                onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
              >
                <FaChevronRight aria-hidden="true" />
              </button>
            </div>
          </footer>
        </div>
      </section>
    </main>
  );
};

export default UserCompareManager;
