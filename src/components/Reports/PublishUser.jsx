import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaChartLine,
  FaChevronLeft,
  FaChevronRight,
  FaDownload,
  FaExclamationCircle,
  FaSearch,
  FaSyncAlt,
  FaTrophy,
  FaUsers,
} from "react-icons/fa";
import Cookies from "js-cookie";
import { buildUrl } from "../../api";
import "./PublishUser.css";

const REPORT_TABS = [
  { label: "Product Categories", to: "/reports/productcategories" },
  { label: "Publish Status", to: "/reports/productpublishstatus" },
  { label: "Launch Timing", to: "/reports/launch-timing" },
  { label: "User Activity", to: "/reports/useractivity" },
  { label: "Recent Activity", to: "/reports/recentactivity" },
  { label: "Trending", to: "/reports/trending" },
  { label: "Analytics", to: "/reports/compare-analytics" },
  { label: "Submissions", to: "/reports/contact-submissions" },
];

const numberFormatter = new Intl.NumberFormat("en-US");
const formatCount = (value) => numberFormatter.format(Number(value) || 0);

const normalizeUser = (row = {}, index = 0) => {
  const rawCount = Number(
    row.published_count ??
      row.publishedCount ??
      row.publications ??
      row.product_count ??
      row.count ??
      0,
  );

  return {
    id: String(row.id ?? row.user_id ?? index + 1),
    user_name: String(
      row.user_name ?? row.username ?? row.name ?? row.full_name ?? "Unknown user",
    ),
    email: String(row.email ?? row.user_email ?? ""),
    published_count:
      Number.isFinite(rawCount) && rawCount > 0 ? Math.round(rawCount) : 0,
  };
};

const normalizeActivity = (row = {}) => {
  const updatedAt = row.updated_at ? new Date(row.updated_at) : null;

  return {
    userId: row.published_by == null ? "" : String(row.published_by),
    userName: String(row.user_name || ""),
    email: String(row.email || ""),
    isPublished: Boolean(row.is_published),
    updatedAt:
      updatedAt && !Number.isNaN(updatedAt.getTime()) ? updatedAt : null,
  };
};

const getRows = (payload) => {
  if (Array.isArray(payload)) return payload;
  const rows =
    payload?.published_by_user ??
    payload?.users ??
    payload?.rows ??
    payload?.results ??
    payload?.data;
  return Array.isArray(rows) ? rows : [];
};

const getUserInitials = (name) =>
  String(name || "?")
    .trim()
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase())
    .join("")
    .slice(0, 2) || "?";

const getUserKey = (user) => user.id || user.email || user.user_name;

const getActivityKey = (activity) =>
  activity.userId || activity.email || activity.userName;

const getDayKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const formatDay = (date, options = { month: "short", day: "numeric" }) =>
  new Intl.DateTimeFormat("en-US", options).format(date);

const quoteCsv = (value) => {
  const text = String(value ?? "");
  const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
};

const PublishedByUserReport = () => {
  const [users, setUsers] = useState([]);
  const [activityRecords, setActivityRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("published_count");
  const [sortDirection, setSortDirection] = useState("desc");
  const [dateRange, setDateRange] = useState(30);
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const fetchReportData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = Cookies.get("authToken");
      const headers = {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        "Content-Type": "application/json",
      };
      const [usersResponse, activityResponse] = await Promise.all([
        fetch(buildUrl("/api/reports/published-by-user"), {
          method: "GET",
          headers,
        }),
        fetch(buildUrl("/api/reports/recent-publish-activity"), {
          method: "GET",
          headers,
        }),
      ]);

      if (!usersResponse.ok) {
        throw new Error(
          `Unable to load publisher totals (HTTP ${usersResponse.status})`,
        );
      }
      if (!activityResponse.ok) {
        throw new Error(
          `Unable to load recent activity (HTTP ${activityResponse.status})`,
        );
      }

      const [usersPayload, activityPayload] = await Promise.all([
        usersResponse.json(),
        activityResponse.json(),
      ]);
      const normalizedUsers = getRows(usersPayload)
        .map(normalizeUser)
        .sort((left, right) => right.published_count - left.published_count);
      const normalizedActivity = Array.isArray(
        activityPayload?.recent_publish_activity,
      )
        ? activityPayload.recent_publish_activity.map(normalizeActivity)
        : [];

      setUsers(normalizedUsers);
      setActivityRecords(normalizedActivity);
      setPage(1);
    } catch (requestError) {
      setError(requestError?.message || "Failed to load user activity.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReportData();
  }, [fetchReportData]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    const rows = users.filter(
      (user) =>
        !query ||
        user.user_name.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query),
    );

    return rows.sort((left, right) => {
      const leftValue = sortKey === "user_name"
        ? left.user_name.toLowerCase()
        : left.published_count;
      const rightValue = sortKey === "user_name"
        ? right.user_name.toLowerCase()
        : right.published_count;
      const comparison =
        typeof leftValue === "string"
          ? leftValue.localeCompare(rightValue, undefined, {
              numeric: true,
              sensitivity: "base",
            })
          : leftValue - rightValue;

      return sortDirection === "asc" ? comparison : -comparison;
    });
  }, [search, sortDirection, sortKey, users]);

  const totalPublished = useMemo(
    () => users.reduce((sum, user) => sum + user.published_count, 0),
    [users],
  );
  const activityWindow = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Array.from({ length: dateRange }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (dateRange - 1 - index));
      return date;
    });
  }, [dateRange]);
  const rangeStart = activityWindow[0];
  const selectedActivityRecords = useMemo(
    () =>
      activityRecords.filter(
        (record) => record.updatedAt && record.updatedAt >= rangeStart,
      ),
    [activityRecords, rangeStart],
  );
  const activityByDay = useMemo(() => {
    const counts = new Map(activityWindow.map((date) => [getDayKey(date), 0]));
    selectedActivityRecords.forEach(({ updatedAt }) => {
      const key = getDayKey(updatedAt);
      if (counts.has(key)) counts.set(key, counts.get(key) + 1);
    });
    return activityWindow.map((date) => ({
      date,
      count: counts.get(getDayKey(date)) || 0,
    }));
  }, [activityWindow, selectedActivityRecords]);
  const monthlyActivity = useMemo(
    () => {
      const monthStart = new Date();
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);
      return activityRecords.filter(
        (record) => record.updatedAt && record.updatedAt >= monthStart,
      ).length;
    },
    [activityRecords],
  );
  const activeUsers = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(1);
    cutoff.setHours(0, 0, 0, 0);
    return new Set(
      activityRecords
        .filter((record) => record.updatedAt && record.updatedAt >= cutoff)
        .map(getActivityKey)
        .filter(Boolean),
    ).size;
  }, [activityRecords]);
  const recentByUser = useMemo(() => {
    const grouped = new Map();
    activityRecords.forEach((record) => {
      const key = getActivityKey(record);
      if (!key) return;
      const current = grouped.get(key) || {
        updated: 0,
        drafts: 0,
        lastActive: null,
      };
      if (record.updatedAt && record.updatedAt >= rangeStart) {
        current.updated += 1;
      }
      if (!record.isPublished) current.drafts += 1;
      if (
        record.updatedAt &&
        (!current.lastActive || record.updatedAt > current.lastActive)
      ) {
        current.lastActive = record.updatedAt;
      }
      grouped.set(key, current);
    });
    return grouped;
  }, [activityRecords, rangeStart]);
  const actionCountsByUser = useMemo(() => {
    const grouped = new Map();
    selectedActivityRecords.forEach((record) => {
      const key = getActivityKey(record);
      if (key) grouped.set(key, (grouped.get(key) || 0) + 1);
    });
    return [...users]
      .map((user) => ({
        ...user,
        recentActions: grouped.get(getUserKey(user)) || 0,
      }))
      .sort((left, right) => right.recentActions - left.recentActions)
      .slice(0, 5);
  }, [selectedActivityRecords, users]);
  const largestActionCount = Math.max(
    1,
    ...actionCountsByUser.map((user) => user.recentActions),
  );
  const chartPoints = useMemo(() => {
    const maxCount = Math.max(1, ...activityByDay.map((day) => day.count));
    const width = 720;
    const height = 152;
    const points = activityByDay.map((day, index) => ({
      ...day,
      x: (index / Math.max(activityByDay.length - 1, 1)) * width,
      y: height - (day.count / maxCount) * (height - 16) - 8,
    }));
    return {
      points,
      line: points.map(({ x, y }) => `${x},${y}`).join(" "),
      area: `0,${height} ${points.map(({ x, y }) => `${x},${y}`).join(" ")} ${width},${height}`,
    };
  }, [activityByDay]);
  const pageCount = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageUsers = filteredUsers.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const toggleSort = (key) => {
    if (sortKey === key) {
      setSortDirection((direction) => (direction === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDirection(key === "user_name" ? "asc" : "desc");
    }
    setPage(1);
  };

  const exportReport = () => {
    const rows = [
      ["Rank", "User", "Email", "Published products", "Recent updates", "Drafts", "Last active", "Contribution"],
      ...filteredUsers.map((user, index) => [
        index + 1,
        user.user_name,
        user.email,
        user.published_count,
        recentByUser.get(getUserKey(user))?.updated || 0,
        recentByUser.get(getUserKey(user))?.drafts || 0,
        recentByUser.get(getUserKey(user))?.lastActive?.toISOString() || "",
        totalPublished
          ? `${((user.published_count / totalPublished) * 100).toFixed(1)}%`
          : "0%",
      ]),
    ];
    const csv = rows.map((row) => row.map(quoteCsv).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "user-publishing-activity.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="user-activity">
      <header className="user-activity__heading">
        <div>
          <h1>User publishing activity</h1>
          <p>Review published product contributions by team member.</p>
        </div>
        <div className="user-activity__heading-actions">
          <button
            className="user-activity__button"
            type="button"
            onClick={exportReport}
            disabled={filteredUsers.length === 0}
          >
            <FaDownload aria-hidden="true" />
            Export report
          </button>
        </div>
      </header>

      <nav className="user-activity__tabs" aria-label="Reports">
        {REPORT_TABS.map((tab) => (
          <Link
            key={tab.to}
            className={`user-activity__tab${tab.to === "/reports/useractivity" ? " is-active" : ""}`}
            to={tab.to}
            aria-current={tab.to === "/reports/useractivity" ? "page" : undefined}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      <section className="user-activity__metrics" aria-label="Publishing summary">
        <article className="user-activity__metric">
          <span className="user-activity__metric-icon user-activity__metric-icon--blue">
            <FaChartLine aria-hidden="true" />
          </span>
          <div className="user-activity__metric-copy">
            <strong>{formatCount(monthlyActivity)}</strong>
            <span>Product updates this month</span>
            <small>Latest 100 product records</small>
          </div>
        </article>
        <article className="user-activity__metric">
          <span className="user-activity__metric-icon user-activity__metric-icon--green">
            <FaUsers aria-hidden="true" />
          </span>
          <div className="user-activity__metric-copy">
            <strong>{formatCount(activeUsers)}</strong>
            <span>Active users</span>
            <small>Updated a product this month</small>
          </div>
        </article>
        <article className="user-activity__metric">
          <span className="user-activity__metric-icon user-activity__metric-icon--amber">
            <FaTrophy aria-hidden="true" />
          </span>
          <div className="user-activity__metric-copy">
            <strong>{formatCount(totalPublished)}</strong>
            <span>Products published</span>
            <small>Across listed publishers</small>
          </div>
        </article>
      </section>

      {error ? (
        <div className="user-activity__error" role="alert">
          <FaExclamationCircle aria-hidden="true" />
          <span>{error}</span>
          <button type="button" onClick={fetchReportData} disabled={loading}>
            Try again
          </button>
        </div>
      ) : null}

      <section className="user-activity__visuals">
        <article className="user-activity__panel">
          <div className="user-activity__panel-heading">
            <div>
              <h2>Admin activity over time</h2>
              <p>Daily updates · latest 100 product records</p>
            </div>
            <span className="user-activity__panel-tag">Last {dateRange} days</span>
          </div>
          {loading && activityRecords.length === 0 ? (
            <div className="user-activity__empty" role="status">
              <FaSyncAlt className="user-activity__spin" aria-hidden="true" />
              Loading user activity…
            </div>
          ) : activityRecords.length === 0 ? (
            <div className="user-activity__empty">
              No dated product activity is available yet.
            </div>
          ) : (
            <div className="user-activity__chart">
              <div className="user-activity__chart-plot">
                <span className="user-activity__chart-y-label">{formatCount(Math.max(1, ...activityByDay.map((day) => day.count)))}</span>
                <svg
                  viewBox="0 0 720 152"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label={`Daily product record updates over the last ${dateRange} days`}
                >
                  <defs>
                    <linearGradient id="user-activity-chart-fill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#3874fa" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#3874fa" stopOpacity="0.015" />
                    </linearGradient>
                  </defs>
                  <line x1="0" y1="8" x2="720" y2="8" />
                  <line x1="0" y1="54" x2="720" y2="54" />
                  <line x1="0" y1="100" x2="720" y2="100" />
                  <line x1="0" y1="151" x2="720" y2="151" />
                  <polygon points={chartPoints.area} />
                  <polyline points={chartPoints.line} />
                </svg>
                <span className="user-activity__chart-y-label user-activity__chart-y-label--bottom">0</span>
              </div>
              <div className="user-activity__chart-x-labels">
                <span>{formatDay(activityWindow[0])}</span>
                <span>{formatDay(activityWindow[Math.floor((dateRange - 1) / 3)])}</span>
                <span>{formatDay(activityWindow[Math.floor(((dateRange - 1) * 2) / 3)])}</span>
                <span>{formatDay(activityWindow[dateRange - 1])}</span>
              </div>
            </div>
          )}
          <div className="user-activity__chart-legend">
            <i aria-hidden="true" />
            Updated products
          </div>
        </article>

        <article className="user-activity__panel user-activity__contributors">
          <div className="user-activity__panel-heading">
            <div>
              <h2>Actions by team member</h2>
              <p>Updated product records in latest report</p>
            </div>
            <span className="user-activity__panel-tag">By user</span>
          </div>
          {actionCountsByUser.length === 0 ? (
            <div className="user-activity__empty">No recent user activity.</div>
          ) : (
            <div className="user-activity__action-bars">
              {actionCountsByUser.map((user) => (
                <div className="user-activity__action-row" key={getUserKey(user)}>
                  <span>{user.user_name}</span>
                  <div><i style={{ width: `${(user.recentActions / largestActionCount) * 100}%` }} /></div>
                  <strong>{formatCount(user.recentActions)}</strong>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      <section className="user-activity__records" aria-labelledby="user-activity-table-title">
        <div className="user-activity__filters">
          <label className="user-activity__search">
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search users or email…"
              aria-label="Search users or email"
            />
          </label>
          <label className="user-activity__date-filter">
            <span className="sr-only">Activity date range</span>
            <select
              value={dateRange}
              onChange={(event) => {
                setDateRange(Number(event.target.value));
                setPage(1);
              }}
            >
              <option value="30">Date range: Last 30 days</option>
              <option value="7">Date range: Last 7 days</option>
              <option value="90">Date range: Last 90 days</option>
            </select>
          </label>
          <button
            className="user-activity__button user-activity__button--refresh"
            type="button"
            onClick={fetchReportData}
            disabled={loading}
          >
            <FaSyncAlt
              className={loading ? "user-activity__spin" : ""}
              aria-hidden="true"
            />
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>

        <div className="user-activity__table-wrap">
          <div className="user-activity__table-heading">
            <div>
              <h2 id="user-activity-table-title">Publishing activity by user</h2>
              <p>Published totals and updates in selected date range</p>
            </div>
            <span>{formatCount(filteredUsers.length)} users</span>
          </div>
          <div className="user-activity__table-scroll">
            <table className="user-activity__table">
              <thead>
                <tr>
                  <th scope="col">User</th>
                  <th scope="col" aria-sort={sortKey === "published_count" ? sortDirection === "asc" ? "ascending" : "descending" : "none"}>
                    <button type="button" onClick={() => toggleSort("published_count")}>
                      Published
                      <span aria-hidden="true">{sortKey === "published_count" ? (sortDirection === "asc" ? "↑" : "↓") : "↕"}</span>
                    </button>
                  </th>
                  <th scope="col">Updated</th>
                  <th scope="col">Drafts</th>
                  <th scope="col">Last active</th>
                </tr>
              </thead>
              <tbody>
                {pageUsers.map((user) => {
                  const recent = recentByUser.get(getUserKey(user)) || {};
                  const initials = getUserInitials(user.user_name);
                  return (
                    <tr key={getUserKey(user)}>
                      <td>
                        <span className="user-activity__user">
                          <span className="user-activity__avatar" aria-hidden="true">
                            {initials}
                          </span>
                          {user.user_name}
                        </span>
                      </td>
                      <td className="user-activity__count">
                        {formatCount(user.published_count)}
                      </td>
                      <td>{formatCount(recent.updated || 0)}</td>
                      <td>{formatCount(recent.drafts || 0)}</td>
                      <td>
                        {recent.lastActive
                          ? formatDay(recent.lastActive, {
                              weekday: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "—"}
                      </td>
                    </tr>
                );
              })}
                {!loading && pageUsers.length === 0 ? (
                  <tr>
                    <td className="user-activity__empty-cell" colSpan="5">
                      {error
                        ? "User activity could not be loaded."
                        : search
                          ? "No users match your search."
                          : "No publishing activity is available yet."}
                    </td>
                  </tr>
                ) : null}
                {loading && users.length === 0 ? (
                  <tr>
                    <td className="user-activity__empty-cell" colSpan="5">
                      Loading user activity…
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <footer className="user-activity__table-footer">
            <span>
              Showing {filteredUsers.length ? (currentPage - 1) * pageSize + 1 : 0}–
              {Math.min(currentPage * pageSize, filteredUsers.length)} of{" "}
              {filteredUsers.length} publishers · report is limited to 100
            </span>
            <div className="user-activity__pagination">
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

export default PublishedByUserReport;
