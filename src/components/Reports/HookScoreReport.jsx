import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaBolt,
  FaCheckCircle,
  FaChevronLeft,
  FaChevronRight,
  FaDownload,
  FaExclamationCircle,
  FaMobileAlt,
  FaSearch,
  FaStar,
  FaSyncAlt,
} from "react-icons/fa";
import { buildUrl, getAuthToken } from "../../api";
import { formatScore, normalizeDateValue } from "./reportHelpers";
import "./HookScoreReport.css";

const REPORT_TABS = [
  { label: "Product Categories", to: "/reports/productcategories" },
  { label: "Publish Status", to: "/reports/productpublishstatus" },
  { label: "Launch Timing", to: "/reports/launch-timing" },
  { label: "User Activity", to: "/reports/useractivity" },
  { label: "Recent Activity", to: "/reports/recentactivity" },
  { label: "Trending", to: "/reports/trending" },
  { label: "Analytics", to: "/reports/hook-score" },
  { label: "Submissions", to: "/reports/contact-submissions" },
];

const PAGE_SIZE = 5;

const toScore = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : null;
};

const formatCount = (value) =>
  Number(value || 0).toLocaleString("en-US", { maximumFractionDigits: 0 });

const getCalculatedAt = (row) =>
  row?.hook_calculated_at || row?.dynamic_calculated_at || row?.created_at;

const getCategoryName = (row) =>
  String(row?.category || row?.product_type || "Uncategorized").trim() ||
  "Uncategorized";

const getScoreStatus = (score) => {
  if (score === null) return { label: "Not scored", tone: "neutral" };
  if (score >= 75) return { label: "Strong", tone: "strong" };
  if (score >= 55) return { label: "Good", tone: "good" };
  return { label: "Review", tone: "review" };
};

const makeCsvValue = (value) => {
  const text = String(value ?? "");
  const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
};

const formatDate = (date, options = { month: "short", day: "numeric" }) =>
  new Intl.DateTimeFormat("en-US", options).format(date);

const HookScoreReport = () => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recomputing, setRecomputing] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [dateRange, setDateRange] = useState(30);
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = getAuthToken();
      const response = await fetch(buildUrl("/api/smartphone"), {
        method: "GET",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(`Unable to load Hook Score report (HTTP ${response.status})`);
      }

      const data = await response.json();
      if (!Array.isArray(data?.smartphones)) {
        throw new Error("The Hook Score response did not contain smartphone data.");
      }
      setRows(data.smartphones);
    } catch (requestError) {
      setError(requestError?.message || "Failed to load Hook Score data.");
    } finally {
      setLoading(false);
    }
  }, []);

  const recomputeReport = useCallback(async () => {
    setRecomputing(true);
    setError("");

    try {
      const token = getAuthToken();
      const response = await fetch(buildUrl("/api/admin/hook-score/recompute"), {
        method: "POST",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(`Unable to recompute Hook Scores (HTTP ${response.status})`);
      }
      await response.json();
      await fetchReport();
    } catch (requestError) {
      setError(requestError?.message || "Failed to recompute Hook Scores.");
    } finally {
      setRecomputing(false);
    }
  }, [fetchReport]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const scoredRows = useMemo(
    () =>
      rows
        .map((row) => ({ ...row, reportScore: toScore(row?.hook_score) }))
        .filter((row) => row.reportScore !== null),
    [rows],
  );
  const latestCalculation = useMemo(
    () =>
      rows.reduce((latest, row) => {
        const timestamp = normalizeDateValue(getCalculatedAt(row));
        return timestamp !== null && (latest === null || timestamp > latest)
          ? timestamp
          : latest;
      }, null),
    [rows],
  );
  const averageScore = scoredRows.length
    ? scoredRows.reduce((sum, row) => sum + row.reportScore, 0) /
      scoredRows.length
    : null;
  const needsReview = scoredRows.filter((row) => row.reportScore < 55).length;

  const categories = useMemo(
    () =>
      [...new Set(rows.map(getCategoryName))].sort((left, right) =>
        left.localeCompare(right),
      ),
    [rows],
  );

  const rangeStart = useMemo(() => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (dateRange - 1));
    return date;
  }, [dateRange]);

  const rangeRows = useMemo(
    () =>
      scoredRows.filter((row) => {
        const timestamp = normalizeDateValue(getCalculatedAt(row));
        return timestamp !== null && timestamp >= rangeStart.getTime();
      }),
    [rangeStart, scoredRows],
  );

  const categoryStats = useMemo(() => {
    const grouped = new Map();
    rangeRows.forEach((row) => {
      const name = getCategoryName(row);
      const current = grouped.get(name) || { total: 0, sum: 0 };
      current.total += 1;
      current.sum += row.reportScore;
      grouped.set(name, current);
    });

    return [...grouped.entries()]
      .map(([name, value]) => ({
        name,
        total: value.total,
        average: value.sum / value.total,
      }))
      .sort((left, right) => right.average - left.average);
  }, [rangeRows]);

  const trendPoints = useMemo(() => {
    const grouped = new Map();
    rangeRows.forEach((row) => {
      const timestamp = normalizeDateValue(getCalculatedAt(row));
      if (timestamp === null) return;
      const date = new Date(timestamp);
      date.setHours(0, 0, 0, 0);
      const key = date.toISOString().slice(0, 10);
      const current = grouped.get(key) || { date, count: 0, sum: 0 };
      current.count += 1;
      current.sum += row.reportScore;
      grouped.set(key, current);
    });

    const values = [...grouped.values()].sort(
      (left, right) => left.date - right.date,
    );
    if (!values.length) return { line: "", area: "", values: [] };

    const width = 720;
    const height = 152;
    const maxScore = 100;
    const spanMs = Math.max(
      1,
      new Date().setHours(23, 59, 59, 999) - rangeStart.getTime(),
    );
    const plotted = values.map((value) => ({
      ...value,
      x: Math.max(
        0,
        Math.min(
          width,
          ((value.date.getTime() - rangeStart.getTime()) / spanMs) * width,
        ),
      ),
      y: height - (value.sum / value.count / maxScore) * (height - 16) - 8,
    }));
    const line = plotted.map(({ x, y }) => `${x},${y}`).join(" ");

    return {
      line,
      area: `0,${height} ${line} ${width},${height}`,
      points: plotted,
      values,
    };
  }, [rangeRows, rangeStart]);

  const filteredRows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return rangeRows
      .filter(
        (row) => category === "all" || getCategoryName(row) === category,
      )
      .filter((row) => {
        if (!normalizedQuery) return true;
        return [
          row?.name,
          row?.brand_name,
          row?.model,
          row?.product_id,
          getCategoryName(row),
        ].some((value) =>
          String(value ?? "").toLowerCase().includes(normalizedQuery),
        );
      })
      .sort((left, right) => right.reportScore - left.reportScore);
  }, [category, query, rangeRows]);

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = filteredRows.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const exportReport = () => {
    const csvRows = [
      ["Product", "Category", "Hook score", "Difference from average", "Review status", "Last calculated"],
      ...filteredRows.map((row) => {
        const status = getScoreStatus(row.reportScore);
        const timestamp = normalizeDateValue(getCalculatedAt(row));
        return [
          row.name || "Untitled product",
          getCategoryName(row),
          row.reportScore.toFixed(2),
          averageScore === null
            ? ""
            : (row.reportScore - averageScore).toFixed(2),
          status.label,
          timestamp === null ? "" : new Date(timestamp).toISOString(),
        ];
      }),
    ];
    const csv = csvRows
      .map((row) => row.map(makeCsvValue).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "hook-score-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const gridLines = [0, 1, 2, 3].map((index) => 8 + index * 46);
  const categoryMessage = rangeRows.length
    ? "Average score · selected calculation period"
    : "No scored products calculated in this period";

  return (
    <div className="hook-score-report">
      <header className="hook-score-report__heading">
        <div>
          <h1>Hook score analytics</h1>
          <p>Analyse product Hook Score performance and score distribution.</p>
        </div>
        <div className="hook-score-report__heading-actions">
          <button
            type="button"
            className="hook-score-report__button"
            onClick={exportReport}
            disabled={filteredRows.length === 0}
          >
            <FaDownload aria-hidden="true" />
            Export report
          </button>
          <button
            type="button"
            className="hook-score-report__button"
            onClick={fetchReport}
            disabled={loading}
          >
            <FaSyncAlt
              className={loading ? "hook-score-report__spin" : ""}
              aria-hidden="true"
            />
            Refresh
          </button>
          <button
            type="button"
            className="hook-score-report__button hook-score-report__button--primary"
            onClick={recomputeReport}
            disabled={recomputing}
          >
            <FaBolt
              className={recomputing ? "hook-score-report__spin" : ""}
              aria-hidden="true"
            />
            {recomputing ? "Recomputing…" : "Recompute scores"}
          </button>
        </div>
      </header>

      <nav className="hook-score-report__tabs" aria-label="Reports">
        {REPORT_TABS.map((tab) => (
          <Link
            key={tab.to}
            className={`hook-score-report__tab${tab.to === "/reports/hook-score" ? " is-active" : ""}`}
            to={tab.to}
            aria-current={tab.to === "/reports/hook-score" ? "page" : undefined}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      <section className="hook-score-report__metrics" aria-label="Hook Score summary">
        <article className="hook-score-report__metric">
          <span className="hook-score-report__metric-icon hook-score-report__metric-icon--blue">
            <FaStar aria-hidden="true" />
          </span>
          <div className="hook-score-report__metric-copy">
            <strong>{averageScore === null ? "—" : formatScore(averageScore, 1)}</strong>
            <span>Average hook score</span>
          </div>
          <small>
            {latestCalculation === null
              ? "No calculation date"
              : `Updated ${formatDate(new Date(latestCalculation), {
                  month: "short",
                  day: "numeric",
                })}`}
          </small>
        </article>
        <article className="hook-score-report__metric">
          <span className="hook-score-report__metric-icon hook-score-report__metric-icon--green">
            <FaCheckCircle aria-hidden="true" />
          </span>
          <div className="hook-score-report__metric-copy">
            <strong>{formatCount(scoredRows.length)}</strong>
            <span>Scored products</span>
          </div>
          <small>{formatCount(rows.length)} tracked</small>
        </article>
        <article className="hook-score-report__metric">
          <span className="hook-score-report__metric-icon hook-score-report__metric-icon--amber">
            <FaExclamationCircle aria-hidden="true" />
          </span>
          <div className="hook-score-report__metric-copy">
            <strong>{formatCount(needsReview)}</strong>
            <span>Needs review</span>
          </div>
          <small>Score below 55</small>
        </article>
      </section>

      {error ? (
        <div className="hook-score-report__error" role="alert">
          <FaExclamationCircle aria-hidden="true" />
          <span>{error}</span>
          <button type="button" onClick={fetchReport} disabled={loading}>
            Try again
          </button>
        </div>
      ) : null}

      <section className="hook-score-report__charts">
        <article className="hook-score-report__panel hook-score-report__trend-panel">
          <div className="hook-score-report__panel-heading">
            <div>
              <h2>Hook score trend</h2>
              <p>Current product scores grouped by latest calculation date</p>
            </div>
            <span className="hook-score-report__panel-tag">
              Last {dateRange} days
            </span>
          </div>
          {loading && rows.length === 0 ? (
            <div className="hook-score-report__empty" role="status">
              <FaSyncAlt className="hook-score-report__spin" aria-hidden="true" />
              Loading Hook Score data…
            </div>
          ) : trendPoints.values.length === 0 ? (
            <div className="hook-score-report__empty">
              No score calculations in the selected date range.
            </div>
          ) : (
            <div className="hook-score-report__chart">
              <div className="hook-score-report__chart-plot">
                <svg
                  viewBox="0 0 720 152"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="Average current Hook Score by calculation date"
                >
                  <defs>
                    <linearGradient id="hook-score-chart-fill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#3874fa" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#3874fa" stopOpacity="0.015" />
                    </linearGradient>
                  </defs>
                  {gridLines.map((y) => (
                    <line key={y} x1="0" y1={y} x2="720" y2={y} />
                  ))}
                  <polygon points={trendPoints.area} />
                  <polyline points={trendPoints.line} />
                  {trendPoints.points.map((point) => (
                    <circle
                      key={point.date.toISOString()}
                      cx={point.x}
                      cy={point.y}
                      r="3.5"
                    />
                  ))}
                </svg>
                <span className="hook-score-report__chart-scale hook-score-report__chart-scale--top">
                  100
                </span>
                <span className="hook-score-report__chart-scale hook-score-report__chart-scale--bottom">
                  0
                </span>
              </div>
              <div className="hook-score-report__chart-dates">
                <span>{formatDate(rangeStart)}</span>
                <span>{formatDate(new Date())}</span>
              </div>
            </div>
          )}
          <div className="hook-score-report__legend">
            <i aria-hidden="true" />
            Average Hook Score
            <span>{categoryMessage}</span>
          </div>
        </article>

        <article className="hook-score-report__panel hook-score-report__category-panel">
          <div className="hook-score-report__panel-heading">
            <div>
              <h2>Average score by category</h2>
              <p>Current period · {formatCount(rangeRows.length)} scored products</p>
            </div>
            <span className="hook-score-report__panel-tag">By category</span>
          </div>
          {categoryStats.length === 0 ? (
            <div className="hook-score-report__empty">
              No category scores are available for this period.
            </div>
          ) : (
            <div className="hook-score-report__category-bars">
              {categoryStats.slice(0, 6).map((item) => (
                <div className="hook-score-report__category-row" key={item.name}>
                  <span>{item.name}</span>
                  <div
                    className="hook-score-report__bar-track"
                    aria-label={`${item.name}: average score ${formatScore(item.average, 1)}`}
                  >
                    <i style={{ width: `${(item.average / 100) * 100}%` }} />
                  </div>
                  <strong>{formatScore(item.average, 1)}</strong>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      <section className="hook-score-report__records" aria-labelledby="hook-score-table-title">
        <div className="hook-score-report__filters">
          <label className="hook-score-report__search">
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Search report data…"
              aria-label="Search products"
            />
          </label>
          <label>
            <span className="sr-only">Date range</span>
            <select
              value={dateRange}
              onChange={(event) => {
                setDateRange(Number(event.target.value));
                setPage(1);
              }}
            >
              <option value="30">Date range: Last 30 days</option>
              <option value="90">Date range: Last 90 days</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Category</span>
            <select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">Category: All</option>
              {categories.map((name) => (
                <option key={name} value={name}>Category: {name}</option>
              ))}
            </select>
          </label>
          <button
            className="hook-score-report__button hook-score-report__refresh"
            type="button"
            onClick={fetchReport}
            disabled={loading}
          >
            <FaSyncAlt
              className={loading ? "hook-score-report__spin" : ""}
              aria-hidden="true"
            />
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>

        <div className="hook-score-report__table-wrap">
          <div className="hook-score-report__table-heading">
            <div>
              <h2 id="hook-score-table-title">Hook score by product</h2>
              <p>Scores and review status for tracked smartphones</p>
            </div>
            <span>{formatCount(filteredRows.length)} products</span>
          </div>
          <div className="hook-score-report__table-scroll">
            <table className="hook-score-report__table">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Category</th>
                  <th scope="col">Hook score</th>
                  <th scope="col">vs average</th>
                  <th scope="col">Review status</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => {
                  const score = row.reportScore;
                  const difference =
                    averageScore === null ? null : score - averageScore;
                  const status = getScoreStatus(score);
                  return (
                    <tr key={row.product_id || row.id || row.name}>
                      <td>
                        <span className="hook-score-report__product">
                          <span className="hook-score-report__product-icon">
                            <FaMobileAlt aria-hidden="true" />
                          </span>
                          <span>
                            <strong>{row.name || "Untitled product"}</strong>
                            <small>{row.brand_name || row.model || "Smartphone"}</small>
                          </span>
                        </span>
                      </td>
                      <td>{getCategoryName(row)}</td>
                      <td>
                        <span className="hook-score-report__score">
                          {formatScore(score, 1)}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`hook-score-report__difference${difference !== null && difference >= 0 ? " is-positive" : " is-negative"}`}
                        >
                          {difference === null
                            ? "—"
                            : `${difference >= 0 ? "+" : ""}${formatScore(difference, 1)}`}
                        </span>
                      </td>
                      <td>
                        <span className={`hook-score-report__status is-${status.tone}`}>
                          {status.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {!loading && pageRows.length === 0 ? (
                  <tr>
                    <td className="hook-score-report__empty-cell" colSpan="5">
                      {error
                        ? "Hook Score data could not be loaded."
                        : "No products match the selected filters."}
                    </td>
                  </tr>
                ) : null}
                {loading && rows.length === 0 ? (
                  <tr>
                    <td className="hook-score-report__empty-cell" colSpan="5">
                      Loading Hook Score data…
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <footer className="hook-score-report__table-footer">
            <span>
              Showing {filteredRows.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–
              {Math.min(currentPage * PAGE_SIZE, filteredRows.length)} of{" "}
              {filteredRows.length} products
            </span>
            <div className="hook-score-report__pagination">
              <button
                type="button"
                aria-label="Previous page"
                disabled={currentPage <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                <FaChevronLeft aria-hidden="true" />
              </button>
              <span>Page {currentPage} of {pageCount}</span>
              <button
                type="button"
                aria-label="Next page"
                disabled={currentPage >= pageCount}
                onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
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

export default HookScoreReport;
