import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaBoxOpen,
  FaChartLine,
  FaCheckCircle,
  FaChevronLeft,
  FaChevronRight,
  FaDownload,
  FaEdit,
  FaExclamationCircle,
  FaSearch,
  FaSyncAlt,
} from "react-icons/fa";
import Cookies from "js-cookie";
import { buildUrl } from "../../api";
import AdminWorkspaceTabs from "../Ui/AdminWorkspaceTabs";
import CommonTable from "../Ui/CommonTable";
import "./ProductPublish.css";

const numberFormatter = new Intl.NumberFormat("en-US");

const formatCount = (value) => numberFormatter.format(Number(value) || 0);

const getDateKey = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatActivityDate = (dateKey) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(new Date(`${dateKey}T12:00:00`));

const normalizeCount = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
};

const getProductTypeLabel = (value) => {
  const type = String(value || "").trim();
  const labels = {
    smartphone: "Smartphones",
    smartphones: "Smartphones",
    laptop: "Laptops",
    laptops: "Laptops",
    tv: "TVs",
    tvs: "TVs",
    home_appliance: "Home Appliances",
    homeappliance: "Home Appliances",
    networking: "Networking",
    network: "Networking",
    audio: "Audio",
    camera: "Cameras",
  };

  return (
    labels[type.toLowerCase()] ||
    type
      .replace(/[_-]+/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase()) ||
    "Other"
  );
};

const getCsvValue = (value) => {
  const text = String(value ?? "");
  const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
};

const ProductPublishStatusReport = () => {
  const [reportData, setReportData] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState("all");
  const [rangeDays, setRangeDays] = useState(30);
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const fetchReportData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = Cookies.get("authToken");
      const requestOptions = {
        method: "GET",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          "Content-Type": "application/json",
        },
      };
      const [statusResponse, activityResponse] = await Promise.all([
        fetch(buildUrl("/api/reports/publish-status"), requestOptions),
        fetch(buildUrl("/api/reports/recent-publish-activity"), requestOptions),
      ]);

      if (!statusResponse.ok) {
        throw new Error(`Unable to load publish status (HTTP ${statusResponse.status})`);
      }
      if (!activityResponse.ok) {
        throw new Error(
          `Unable to load recent publish activity (HTTP ${activityResponse.status})`,
        );
      }

      const [data, activityData] = await Promise.all([
        statusResponse.json(),
        activityResponse.json(),
      ]);
      const rows = Array.isArray(data?.publish_by_type)
        ? data.publish_by_type.map((item) => ({
            product_type: String(item.product_type || "other"),
            published: normalizeCount(item.published),
            drafts: normalizeCount(item.drafts),
            total: normalizeCount(item.total),
          }))
        : [];
      const activityRows = Array.isArray(activityData?.recent_publish_activity)
        ? activityData.recent_publish_activity
            .map((item) => ({
              product_id: String(item.product_id || ""),
              product_name: String(item.product_name || "Unnamed product"),
              product_type: String(item.product_type || "other"),
              is_published: Boolean(item.is_published),
              updated_at: item.updated_at || "",
              updated_by: String(item.user_name || "Unknown"),
            }))
            .filter((item) => getDateKey(item.updated_at))
        : [];
      setReportData(rows);
      setRecentActivity(activityRows);
    } catch (requestError) {
      setError(requestError?.message || "Failed to load publish status data.");
      setReportData([]);
      setRecentActivity([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReportData();
  }, [fetchReportData]);

  const totals = useMemo(
    () =>
      reportData.reduce(
        (sum, item) => ({
          total: sum.total + item.total,
          published: sum.published + item.published,
          drafts: sum.drafts + item.drafts,
        }),
        { total: 0, published: 0, drafts: 0 },
      ),
    [reportData],
  );

  const publishRate = totals.total
    ? (totals.published / totals.total) * 100
    : 0;
  const draftRate = totals.total ? (totals.drafts / totals.total) * 100 : 0;
  const activityChartData = useMemo(() => {
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - rangeDays + 1);
    const activityByDay = new Map();
    const query = search.trim().toLowerCase();

    recentActivity.forEach((item) => {
      if (selectedType !== "all" && item.product_type !== selectedType) return;
      if (
        query &&
        !`${item.product_name} ${getProductTypeLabel(item.product_type)} ${item.updated_by}`
          .toLowerCase()
          .includes(query)
      ) {
        return;
      }

      const dateKey = getDateKey(item.updated_at);
      if (!dateKey || dateKey < getDateKey(startDate) || dateKey > getDateKey(today)) {
        return;
      }
      const current = activityByDay.get(dateKey) || {
        date: dateKey,
        published: 0,
        drafts: 0,
        updatedBy: new Set(),
      };
      if (item.is_published) current.published += 1;
      else current.drafts += 1;
      current.updatedBy.add(item.updated_by);
      activityByDay.set(dateKey, current);
    });

    return Array.from({ length: rangeDays }, (_, index) => {
      const day = new Date(startDate);
      day.setDate(startDate.getDate() + index);
      const dateKey = getDateKey(day);
      const current = activityByDay.get(dateKey);
      return {
        date: dateKey,
        published: current?.published || 0,
        drafts: current?.drafts || 0,
        updatedBy: current ? [...current.updatedBy].join(", ") : "—",
      };
    });
  }, [rangeDays, recentActivity, search, selectedType]);

  const activityChartPaths = useMemo(() => {
    const width = 600;
    const height = 170;
    const top = 10;
    const bottom = height - 10;
    const maxValue = Math.max(
      1,
      ...activityChartData.flatMap((item) => [item.published, item.drafts]),
    );
    const makePoints = (key) =>
      activityChartData
        .map((item, index) => {
          const x =
            activityChartData.length > 1
              ? (index / (activityChartData.length - 1)) * width
              : width / 2;
          const y = bottom - (item[key] / maxValue) * (bottom - top);
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(" ");
    const published = makePoints("published");
    const drafts = makePoints("drafts");
    const publishedCoords = published.split(" ");
    const publishedArea = published
      ? `M ${publishedCoords[0]} L ${publishedCoords.slice(1).join(" L ")} L ${width},${bottom} L 0,${bottom} Z`
      : "";

    return { published, drafts, publishedArea };
  }, [activityChartData]);

  const productTypes = useMemo(
    () =>
      [...new Set(reportData.map((item) => item.product_type))].sort((a, b) =>
        getProductTypeLabel(a).localeCompare(getProductTypeLabel(b)),
      ),
    [reportData],
  );

  const activityTableData = activityChartData.filter(
    (item) => item.published > 0 || item.drafts > 0,
  );
  const pageCount = Math.max(1, Math.ceil(activityTableData.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageRows = activityTableData
    .slice()
    .reverse()
    .slice(
      (currentPage - 1) * pageSize,
      currentPage * pageSize,
    );
  const largestTypeTotal = Math.max(
    1,
    ...reportData.map((item) => item.total),
  );

  const exportReport = () => {
    const headers = ["Date", "Published", "Drafts", "Updates", "Updated by"];
    const rows = activityTableData.slice().reverse().map((item) => [
      item.date,
      item.published,
      item.drafts,
      item.published + item.drafts,
      item.updatedBy,
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map(getCsvValue).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const downloadLink = document.createElement("a");
    downloadLink.href = url;
    downloadLink.download = "product-publish-status.csv";
    document.body.appendChild(downloadLink);
    downloadLink.click();
    downloadLink.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <div className="admin-reference-screen publish-report">
      <header className="admin-reference-heading publish-report__heading">
        <div>
          <h1>Publishing activity report</h1>
          <p>Monitor publication state and publishing coverage across the catalogue.</p>
        </div>
        <div className="publish-report__heading-actions">
          <button
            className="admin-action-button publish-report__button--export"
            type="button"
            onClick={exportReport}
            disabled={loading || activityTableData.length === 0}
          >
            <FaDownload aria-hidden="true" />
            Export report
          </button>
        </div>
      </header>

      <AdminWorkspaceTabs group="reports" />

      <section className="publish-report__metrics" aria-label="Publish summary">
        <article className="publish-report__metric">
          <span className="publish-report__metric-icon publish-report__metric-icon--blue">
            <FaBoxOpen aria-hidden="true" />
          </span>
          <div className="publish-report__metric-copy">
            <span className="publish-report__metric-rate">
              {publishRate.toFixed(1)}%
            </span>
            <strong>{formatCount(totals.published)}</strong>
            <span>Published</span>
          </div>
        </article>
        <article className="publish-report__metric">
          <span className="publish-report__metric-icon publish-report__metric-icon--green">
            <FaEdit aria-hidden="true" />
          </span>
          <div className="publish-report__metric-copy">
            <span className="publish-report__metric-rate">
              {draftRate.toFixed(1)}%
            </span>
            <strong>{formatCount(totals.drafts)}</strong>
            <span>Drafts</span>
          </div>
        </article>
        <article className="publish-report__metric">
          <span className="publish-report__metric-icon publish-report__metric-icon--amber">
            <FaChartLine aria-hidden="true" />
          </span>
          <div className="publish-report__metric-copy">
            <strong>{formatCount(totals.total)}</strong>
            <span>Total products</span>
          </div>
        </article>
        <article className="publish-report__metric">
          <span className="publish-report__metric-icon publish-report__metric-icon--violet">
            <FaCheckCircle aria-hidden="true" />
          </span>
          <div className="publish-report__metric-copy">
            <strong>{publishRate.toFixed(1)}%</strong>
            <span>Publish rate</span>
          </div>
        </article>
      </section>

      <section className="publish-report__visuals">
        <article className="admin-surface-card publish-report__panel publish-report__mix-panel">
          <div className="publish-report__panel-heading">
            <div>
              <h2>Publishing activity over time</h2>
              <p>Latest 100 publish record updates grouped by date</p>
            </div>
            <label className="publish-report__range">
              <span className="sr-only">Activity date range</span>
              <select
                value={rangeDays}
                onChange={(event) => {
                  setRangeDays(Number(event.target.value));
                  setPage(1);
                }}
              >
                <option value={7}>Last 7 days</option>
                <option value={30}>Last 30 days</option>
                <option value={90}>Last 90 days</option>
              </select>
            </label>
          </div>
          {loading && recentActivity.length === 0 ? (
            <div className="publish-report__loading" role="status">
              <FaSyncAlt className="publish-report__spin" aria-hidden="true" />
              Loading recent activity…
            </div>
          ) : !activityChartData.some((item) => item.published || item.drafts) ? (
            <div className="publish-report__chart-empty">
              No publish updates were recorded during this date range.
            </div>
          ) : (
            <div className="publish-report__activity-chart">
              <svg
                className="publish-report__activity-svg"
                viewBox="0 0 600 190"
                role="img"
                aria-label={`Daily publish record updates over the last ${rangeDays} days`}
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="publish-activity-fill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#3478f6" stopOpacity=".2" />
                    <stop offset="100%" stopColor="#3478f6" stopOpacity=".02" />
                  </linearGradient>
                </defs>
                {[42, 84, 126, 168].map((y) => (
                  <line
                    key={y}
                    x1="0"
                    x2="600"
                    y1={y}
                    y2={y}
                    className="publish-report__activity-gridline"
                  />
                ))}
                <path d={activityChartPaths.publishedArea} fill="url(#publish-activity-fill)" />
                <polyline
                  points={activityChartPaths.published}
                  className="publish-report__activity-line publish-report__activity-line--published"
                />
                <polyline
                  points={activityChartPaths.drafts}
                  className="publish-report__activity-line publish-report__activity-line--drafts"
                />
                <text x="0" y="187">{formatActivityDate(activityChartData[0].date)}</text>
                <text x="300" y="187">
                  {formatActivityDate(activityChartData[Math.floor(rangeDays / 2)].date)}
                </text>
                <text x="600" y="187" textAnchor="end">
                  {formatActivityDate(activityChartData[rangeDays - 1].date)}
                </text>
              </svg>
            </div>
          )}
          <div className="publish-report__legend">
            <span><i className="is-published" /> Published</span>
            <span><i className="is-draft" /> Draft</span>
          </div>
        </article>

        <article className="admin-surface-card publish-report__panel publish-report__rate-panel">
          <div className="publish-report__panel-heading">
            <div>
              <h2>Status by product type</h2>
              <p>Current published and draft counts by product type</p>
            </div>
            <span className="publish-report__panel-tag">By type</span>
          </div>
          <div className="publish-report__type-bars">
            {reportData.length === 0 ? (
              <div className="publish-report__chart-empty">
                No product status data is available yet.
              </div>
            ) : (
              reportData
                .slice()
                .sort((left, right) => right.total - left.total)
                .slice(0, 6)
                .map((item) => {
                  const scale = (item.total / largestTypeTotal) * 100;
                  return (
                    <div className="publish-report__bar-row" key={item.product_type}>
                      <span className="publish-report__bar-label">
                        {getProductTypeLabel(item.product_type)}
                      </span>
                      <div
                        className="publish-report__bar-track"
                        role="img"
                        aria-label={`${getProductTypeLabel(item.product_type)}: ${formatCount(item.published)} published and ${formatCount(item.drafts)} drafts`}
                      >
                        <div
                          className="publish-report__bar-total"
                          style={{ width: `${scale}%` }}
                        >
                          <span
                            className="publish-report__bar-published"
                            style={{
                              width: `${item.total ? (item.published / item.total) * 100 : 0}%`,
                            }}
                          />
                        </div>
                      </div>
                      <strong>{formatCount(item.total)}</strong>
                    </div>
                  );
                })
            )}
          </div>
          <div className="publish-report__legend">
            <span><i className="is-published" /> Published</span>
            <span><i className="is-draft" /> Draft</span>
          </div>
        </article>
      </section>

      <section className="publish-report__records" aria-labelledby="publish-records-title">
        <div className="publish-report__filters admin-reference-toolbar">
          <label className="publish-report__search">
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search report data..."
              aria-label="Search publishing activity"
            />
          </label>
          <label className="publish-report__select-label">
            <span className="sr-only">Filter by product type</span>
            <select
              value={selectedType}
              onChange={(event) => {
                setSelectedType(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">Product type: All</option>
              {productTypes.map((type) => (
                <option key={type} value={type}>{getProductTypeLabel(type)}</option>
              ))}
            </select>
          </label>
          <button
            className="admin-action-button publish-report__button--refresh"
            type="button"
            onClick={fetchReportData}
            disabled={loading}
          >
            <FaSyncAlt
              className={loading ? "publish-report__spin" : ""}
              aria-hidden="true"
            />
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>

        {error ? (
          <div className="admin-reference-error publish-report__error" role="alert">
            <FaExclamationCircle aria-hidden="true" />
            <span>{error}</span>
            <button type="button" onClick={fetchReportData} disabled={loading}>
              Try again
            </button>
          </div>
        ) : null}

        <div className="admin-reference-table-card publish-report__table-wrap">
          <div className="publish-report__table-heading">
            <div>
              <h2 id="publish-records-title">Publish status by product type</h2>
              <p>Detailed counts from the current product catalogue</p>
            </div>
            <span>{formatCount(activityTableData.length)} active days</span>
          </div>
          <div className="publish-report__table-scroll">
            <CommonTable className="hooks-table-compact">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Published</th>
                  <th scope="col">Draft</th>
                  <th scope="col">Updates</th>
                  <th scope="col">Updated by</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((item) => (
                  <tr key={item.date}>
                    <td>{formatActivityDate(item.date)}</td>
                    <td>{formatCount(item.published)}</td>
                    <td>{formatCount(item.drafts)}</td>
                    <td>{formatCount(item.published + item.drafts)}</td>
                    <td>{item.updatedBy}</td>
                  </tr>
                ))}
                {!loading && pageRows.length === 0 ? (
                  <tr>
                    <td colSpan="5">
                      {error
                        ? "Report data could not be loaded."
                        : "No activity matches your filters."}
                    </td>
                  </tr>
                ) : null}
                {loading && reportData.length === 0 ? (
                  <tr>
                    <td colSpan="5">
                      Loading publish status…
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </CommonTable>
          </div>
          <footer className="admin-reference-pagination publish-report__table-footer">
            <span>
              Showing {activityTableData.length ? (currentPage - 1) * pageSize + 1 : 0}–
              {Math.min(currentPage * pageSize, activityTableData.length)} of{" "}
              {activityTableData.length} active days
            </span>
            <div className="publish-report__pagination">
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
                onClick={() =>
                  setPage((value) => Math.min(pageCount, value + 1))
                }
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

export default ProductPublishStatusReport;
