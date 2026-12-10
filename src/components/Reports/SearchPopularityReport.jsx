import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaChevronLeft,
  FaChevronRight,
  FaCube,
  FaDownload,
  FaExclamationCircle,
  FaFire,
  FaSearch,
  FaSyncAlt,
} from "react-icons/fa";
import CommonTable from "../Ui/CommonTable";
import AdminWorkspaceTabs from "../Ui/AdminWorkspaceTabs";
import { buildUrl, getAuthToken } from "../../api";
import { EMPTY_TEXT, formatDateTime, formatScore } from "./reportHelpers";
import "./SearchPopularityReport.css";

const PRODUCT_TYPES = [
  { value: "all", label: "All product types" },
  { value: "smartphone", label: "Smartphones" },
  { value: "laptop", label: "Laptops" },
  { value: "tv", label: "TVs" },
  { value: "networking", label: "Networking" },
];

const PAGE_SIZE = 5;
const numberFormatter = new Intl.NumberFormat("en-US");
const compactFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const formatCount = (value) =>
  numberFormatter.format(Math.max(0, Number(value) || 0));

const formatCompactCount = (value) =>
  compactFormatter.format(Math.max(0, Number(value) || 0));

const formatType = (value) =>
  String(value || "Other")
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

const quoteCsv = (value) => {
  const text = String(value ?? "");
  const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
};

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

const SearchPopularityReport = () => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [productType, setProductType] = useState("all");
  const [days, setDays] = useState(30);
  const [page, setPage] = useState(1);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setRefreshing(true);
    setError("");

    try {
      const params = new URLSearchParams({
        days: String(days),
        limit: "250",
      });
      if (productType !== "all") params.set("productType", productType);

      const token = getAuthToken();
      const response = await fetch(
        buildUrl(`/api/admin/search-popularity?${params.toString()}`),
        {
          method: "GET",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            "Content-Type": "application/json",
          },
        },
      );

      if (!response.ok) {
        throw new Error(
          `Unable to load Search Popularity data (HTTP ${response.status})`,
        );
      }

      const payload = await response.json();
      if (!Array.isArray(payload?.devices)) {
        throw new Error("The Search Popularity response did not contain product data.");
      }
      setRows(payload.devices);
    } catch (requestError) {
      setError(requestError?.message || "Failed to load Search Popularity data.");
      setRows([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [days, productType]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const searchedRows = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      [
        row?.name,
        row?.brand_name,
        row?.product_type,
        row?.detail_path,
        row?.badge,
      ].some((value) => String(value ?? "").toLowerCase().includes(term)),
    );
  }, [query, rows]);

  const summary = useMemo(() => {
    const scoredRows = rows.filter(
      (row) => toNumber(row?.search_popularity_score) !== null,
    );
    const totalSearches = rows.reduce(
      (total, row) => total + Math.max(0, Number(row?.search_count_30d) || 0),
      0,
    );
    const averageScore = scoredRows.length
      ? scoredRows.reduce(
          (total, row) => total + Number(row.search_popularity_score),
          0,
        ) / scoredRows.length
      : null;

    return { totalSearches, averageScore, scoredCount: scoredRows.length };
  }, [rows]);

  const categoryStats = useMemo(() => {
    const grouped = new Map();
    rows.forEach((row) => {
      const type = row?.product_type || "other";
      const current = grouped.get(type) || { searches: 0, products: 0 };
      current.searches += Math.max(0, Number(row?.search_count_30d) || 0);
      current.products += 1;
      grouped.set(type, current);
    });

    return [...grouped.entries()]
      .map(([type, stats]) => ({ type, ...stats }))
      .sort((left, right) => right.searches - left.searches);
  }, [rows]);

  const chartData = useMemo(
    () =>
      [...rows]
        .sort(
          (left, right) =>
            (Number(right?.search_count_30d) || 0) -
            (Number(left?.search_count_30d) || 0),
        )
        .slice(0, 12)
        .map((row) => ({
          name: row?.name || "Product",
          searches: Math.max(0, Number(row?.search_count_30d) || 0),
        })),
    [rows],
  );

  const chartGeometry = useMemo(() => {
    const width = 720;
    const height = 150;
    if (!chartData.length) return { points: [], line: "", area: "", max: 0 };

    const max = Math.max(1, ...chartData.map((item) => item.searches));
    const points = chartData.map((item, index) => ({
      ...item,
      x: chartData.length === 1 ? width / 2 : (index / (chartData.length - 1)) * width,
      y: height - (item.searches / max) * (height - 20) - 10,
    }));
    const line = points.map((point) => `${point.x},${point.y}`).join(" ");
    return {
      points,
      line,
      area: `0,${height} ${line} ${width},${height}`,
      max,
    };
  }, [chartData]);

  const totalPages = Math.max(1, Math.ceil(searchedRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = searchedRows.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const pageNumbers = getPageNumbers(currentPage, totalPages);
  const maxCategorySearches = Math.max(
    1,
    ...categoryStats.map((item) => item.searches),
  );

  const exportCsv = () => {
    const data = [
      [
        "Product",
        "Product type",
        "Brand",
        `Searches (${days} days)`,
        "Popularity score",
        "Search weight",
        `Views (${days} days)`,
        "Last search",
      ],
      ...searchedRows.map((row) => [
        row?.name || "",
        formatType(row?.product_type),
        row?.brand_name || "",
        row?.search_count_30d || 0,
        row?.search_popularity_score ?? "",
        row?.search_weight ?? "",
        row?.views_30d || 0,
        row?.last_search_at || "",
      ]),
    ];
    const content = data.map((record) => record.map(quoteCsv).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "search-popularity-report.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <main className="search-popularity">
      <header className="search-popularity__header">
        <div>
          <h1>Search popularity</h1>
          <p>
            Understand high-volume products and search demand across the catalogue.
          </p>
        </div>
        <div className="search-popularity__header-actions">
          <button
            type="button"
            className="search-popularity__button"
            onClick={exportCsv}
            disabled={!searchedRows.length}
          >
            <FaDownload aria-hidden="true" />
            Export report
          </button>
          <button
            type="button"
            className="search-popularity__button"
            onClick={fetchReport}
            disabled={refreshing}
          >
            <FaSyncAlt
              className={refreshing ? "search-popularity__spin" : ""}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>
      </header>

      <AdminWorkspaceTabs group="reports" />

      <section className="search-popularity__metrics" aria-label="Search summary">
        <article className="search-popularity__metric">
          <span className="search-popularity__metric-icon is-blue">
            <FaSearch aria-hidden="true" />
          </span>
          <div>
            <strong>{formatCompactCount(summary.totalSearches)}</strong>
            <span>Searches across returned products</span>
          </div>
          <small>Last {days} days</small>
        </article>
        <article className="search-popularity__metric">
          <span className="search-popularity__metric-icon is-green">
            <FaCube aria-hidden="true" />
          </span>
          <div>
            <strong>{formatCount(rows.length)}</strong>
            <span>Products tracked</span>
          </div>
          <small>{formatCount(summary.scoredCount)} scored</small>
        </article>
        <article className="search-popularity__metric">
          <span className="search-popularity__metric-icon is-amber">
            <FaFire aria-hidden="true" />
          </span>
          <div>
            <strong>
              {summary.averageScore === null
                ? EMPTY_TEXT
                : formatScore(summary.averageScore, 1)}
            </strong>
            <span>Average popularity score</span>
          </div>
          <small>Out of 100</small>
        </article>
      </section>

      {error ? (
        <div className="search-popularity__error" role="alert">
          <FaExclamationCircle aria-hidden="true" />
          <span>{error}</span>
          <button type="button" onClick={fetchReport} disabled={refreshing}>
            Try again
          </button>
        </div>
      ) : null}

      <section className="search-popularity__charts">
        <article className="search-popularity__panel search-popularity__trend-panel">
          <div className="search-popularity__panel-heading">
            <div>
              <h2>Search volume across top results</h2>
              <p>
                Current search counts by product · last {days} days
              </p>
            </div>
            <span className="search-popularity__panel-tag">
              Top {chartData.length} products
            </span>
          </div>

          {loading && !rows.length ? (
            <div className="search-popularity__empty" role="status">
              <FaSyncAlt className="search-popularity__spin" aria-hidden="true" />
              Loading search popularity…
            </div>
          ) : !chartData.length || !summary.totalSearches ? (
            <div className="search-popularity__empty">
              No search events found in this period.
            </div>
          ) : (
            <div className="search-popularity__chart">
              <div className="search-popularity__chart-plot">
                <svg
                  viewBox="0 0 720 150"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="Search volume by highest-volume products"
                >
                  <defs>
                    <linearGradient
                      id="search-popularity-fill"
                      x1="0"
                      x2="0"
                      y1="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#3474ff" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#3474ff" stopOpacity="0.015" />
                    </linearGradient>
                  </defs>
                  {[10, 56, 103, 149].map((y) => (
                    <line key={y} x1="0" y1={y} x2="720" y2={y} />
                  ))}
                  <polygon points={chartGeometry.area} />
                  <polyline points={chartGeometry.line} />
                  {chartGeometry.points.map((point) => (
                    <circle
                      key={point.name}
                      cx={point.x}
                      cy={point.y}
                      r="3"
                    />
                  ))}
                </svg>
                <span className="search-popularity__chart-scale is-top">
                  {formatCompactCount(chartGeometry.max)}
                </span>
                <span className="search-popularity__chart-scale is-bottom">0</span>
              </div>
              <div className="search-popularity__chart-labels">
                <span>Highest search volume</span>
                <span>Top {chartData.length} results</span>
              </div>
            </div>
          )}
          <div className="search-popularity__legend">
            <i aria-hidden="true" />
            Product search events in the selected period
            <span>Not a historical time series</span>
          </div>
        </article>

        <article className="search-popularity__panel search-popularity__category-panel">
          <div className="search-popularity__panel-heading">
            <div>
              <h2>Popular product types</h2>
              <p>Search events across returned products</p>
            </div>
            <span className="search-popularity__panel-tag">By type</span>
          </div>
          {categoryStats.length ? (
            <div className="search-popularity__category-list">
              {categoryStats.slice(0, 5).map((item) => (
                <div className="search-popularity__category-row" key={item.type}>
                  <span>{formatType(item.type)}</span>
                  <div className="search-popularity__bar-track">
                    <i
                      style={{
                        width: `${(item.searches / maxCategorySearches) * 100}%`,
                      }}
                    />
                  </div>
                  <strong>{formatCount(item.searches)}</strong>
                </div>
              ))}
            </div>
          ) : (
            <div className="search-popularity__empty search-popularity__empty--small">
              No product-type data for this period.
            </div>
          )}
        </article>
      </section>

      <section className="search-popularity__results">
        <div className="search-popularity__filters">
          <label className="search-popularity__search">
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Search product data…"
              aria-label="Search products"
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
              <option value="7">Date range: Last 7 days</option>
              <option value="30">Date range: Last 30 days</option>
              <option value="90">Date range: Last 90 days</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Product type</span>
            <select
              value={productType}
              onChange={(event) => {
                setProductType(event.target.value);
                setPage(1);
              }}
            >
              {PRODUCT_TYPES.map((option) => (
                <option key={option.value} value={option.value}>
                  Category: {option.label.replace(" product types", "")}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="search-popularity__button search-popularity__refresh"
            onClick={fetchReport}
            disabled={refreshing}
          >
            <FaSyncAlt
              className={refreshing ? "search-popularity__spin" : ""}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>

        <div className="search-popularity__table-card">
          <div className="search-popularity__table-heading">
            <div>
              <h2>Search popularity by product</h2>
              <p>
                Ranked catalogue products · search and engagement signals for the
                selected period
              </p>
            </div>
            <span>{formatCount(searchedRows.length)} products</span>
          </div>
          <div className="search-popularity__table-scroll">
            <CommonTable className="hooks-table-compact">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Product type</th>
                  <th scope="col">
                    <span className="hooks-table-search-desktop-label">
                      Searches ({days}d)
                    </span>
                    <span className="hooks-table-search-mobile-label">
                      Searches
                    </span>
                  </th>
                  <th scope="col">
                    <span className="hooks-table-search-desktop-label">
                      Popularity score
                    </span>
                    <span className="hooks-table-search-mobile-label">
                      Score
                    </span>
                  </th>
                  <th scope="col">Search weight</th>
                  <th scope="col">Views ({days}d)</th>
                  <th scope="col">Last search</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => (
                  <tr key={row?.product_id ?? row?.id ?? row?.name}>
                    <td>
                      <div className="hooks-table-search-product">
                        {row?.image_url ? (
                          <img
                            src={row.image_url}
                            alt=""
                            className="hooks-table-search-image"
                            loading="lazy"
                          />
                        ) : (
                          <span className="hooks-table-search-placeholder">
                            <FaCube aria-hidden="true" />
                          </span>
                        )}
                        <span className="hooks-table-search-product-copy">
                          <strong>{row?.name || "Untitled product"}</strong>
                          <small>{row?.brand_name || "Brand not set"}</small>
                          <small className="hooks-table-search-mobile-meta">
                            {formatType(row?.product_type)}
                          </small>
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="hooks-table-search-type">
                        {formatType(row?.product_type)}
                      </span>
                    </td>
                    <td>
                      {formatCount(row?.search_count_30d)}
                      <small className="hooks-table-search-mobile-meta">
                        {formatCount(row?.views_30d)} views
                      </small>
                    </td>
                    <td>
                      <strong className="hooks-table-search-score">
                        {formatScore(row?.search_popularity_score, 1)}
                      </strong>
                      <small
                        className="hooks-table-search-mobile-meta"
                        title={`Search weight ${formatScore(row?.search_weight, 1)} · Last search ${formatDateTime(row?.last_search_at)}`}
                      >
                        <span>Weight {formatScore(row?.search_weight, 1)}</span>
                        <span>{formatDateTime(row?.last_search_at)}</span>
                      </small>
                    </td>
                    <td>{formatScore(row?.search_weight, 1)}</td>
                    <td>{formatCount(row?.views_30d)}</td>
                    <td>{formatDateTime(row?.last_search_at)}</td>
                  </tr>
                ))}
                {!loading && pageRows.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="hooks-table-empty">
                      {error
                        ? "Search Popularity data could not be loaded."
                        : "No products match the selected filters."}
                    </td>
                  </tr>
                ) : null}
                {loading && rows.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="hooks-table-empty">
                      Loading Search Popularity data…
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </CommonTable>
          </div>
          <footer className="search-popularity__table-footer">
            <span>
              Showing {searchedRows.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–
              {Math.min(currentPage * PAGE_SIZE, searchedRows.length)} of{" "}
              {searchedRows.length} products
            </span>
            <div className="search-popularity__pagination">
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

export default SearchPopularityReport;
