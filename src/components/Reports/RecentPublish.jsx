import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaCheckCircle,
  FaChevronLeft,
  FaChevronRight,
  FaDownload,
  FaExclamationCircle,
  FaSearch,
  FaSpinner,
  FaSyncAlt,
} from "react-icons/fa";
import Cookies from "js-cookie";
import { buildUrl } from "../../api";
import AdminWorkspaceTabs from "../Ui/AdminWorkspaceTabs";
import CommonTable from "../Ui/CommonTable";
import "./RecentPublish.css";

const PAGE_SIZE = 5;

const formatDateTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const getCsvValue = (value) => {
  const text = String(value ?? "");
  const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
};

const RecentPublishActivity = () => {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [selectedUser, setSelectedUser] = useState("all");
  const [timeRange, setTimeRange] = useState("week");
  const [page, setPage] = useState(1);

  const fetchActivityData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = Cookies.get("authToken");
      const response = await fetch(
        buildUrl("/api/reports/recent-publish-activity"),
        {
          method: "GET",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            "Content-Type": "application/json",
          },
        },
      );
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          payload?.message || `Unable to load recent activity (HTTP ${response.status})`,
        );
      }

      const rows = Array.isArray(payload?.recent_publish_activity)
        ? payload.recent_publish_activity
        : [];
      setActivities(rows);
      setPage(1);
    } catch (requestError) {
      console.error("Failed to fetch recent publish activity:", requestError);
      setActivities([]);
      setError(requestError?.message || "Failed to load recent activity.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchActivityData();
  }, [fetchActivityData]);

  const users = useMemo(
    () =>
      [...new Set(activities.map((activity) => activity?.user_name).filter(Boolean))]
        .sort((left, right) => left.localeCompare(right)),
    [activities],
  );

  const filteredActivities = useMemo(() => {
    const query = search.trim().toLowerCase();
    const now = Date.now();
    const rangeDays =
      timeRange === "week" ? 7 : timeRange === "month" ? 30 : null;
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);

    return activities
      .filter((activity) => {
        if (status === "published" && !activity?.is_published) return false;
        if (status === "draft" && activity?.is_published) return false;
        if (selectedUser !== "all" && activity?.user_name !== selectedUser) {
          return false;
        }

        if (rangeDays !== null) {
          const updatedAt = new Date(activity?.updated_at).getTime();
          if (
            Number.isNaN(updatedAt) ||
            updatedAt > now ||
            updatedAt < now - rangeDays * 86400000
          ) {
            return false;
          }
        } else if (timeRange === "today") {
          const updatedAt = new Date(activity?.updated_at).getTime();
          if (Number.isNaN(updatedAt) || updatedAt < todayStart.getTime() || updatedAt > now) {
            return false;
          }
        }

        if (query) {
          const searchable = [
            activity?.product_name,
            activity?.product_type,
            activity?.user_name,
            activity?.email,
            activity?.product_id,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!searchable.includes(query)) return false;
        }

        return true;
      })
      .sort(
        (left, right) =>
          new Date(right?.updated_at).getTime() -
          new Date(left?.updated_at).getTime(),
      );
  }, [activities, search, selectedUser, status, timeRange]);

  const pageCount = Math.max(1, Math.ceil(filteredActivities.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = filteredActivities.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const firstVisible = filteredActivities.length
    ? (currentPage - 1) * PAGE_SIZE + 1
    : 0;
  const lastVisible = Math.min(currentPage * PAGE_SIZE, filteredActivities.length);
  const visiblePageCount = Math.min(4, pageCount);
  const firstPage = Math.max(
    1,
    Math.min(currentPage - 1, pageCount - visiblePageCount + 1),
  );
  const visiblePages = Array.from(
    { length: visiblePageCount },
    (_, index) => firstPage + index,
  );

  const exportReport = () => {
    const headers = ["Activity", "Module", "User", "Date & time", "Status"];
    const rows = filteredActivities.map((activity) => [
      `Updated ${activity?.product_name || "Unnamed product"}`,
      "Products",
      activity?.user_name || "Not assigned",
      formatDateTime(activity?.updated_at),
      activity?.is_published ? "Published" : "Draft",
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map(getCsvValue).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "recent-admin-activity.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const resetPageAndSet = (setter) => (event) => {
    setPage(1);
    setter(event.target.value);
  };

  return (
    <div className="admin-reference-screen admin-recent-activity">
      <AdminWorkspaceTabs group="reports" />

      <header className="admin-reference-heading">
        <div>
          <h1>Recent admin activity</h1>
          <p>Review recent product publication and draft status updates.</p>
        </div>
      </header>

      <section
        className="admin-reference-toolbar admin-recent-activity__filters"
        aria-label="Filter recent activity"
      >
        <label className="admin-reference-search admin-recent-activity__search">
          <FaSearch aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={resetPageAndSet(setSearch)}
            placeholder="Search by name, model or SKU..."
            aria-label="Search activity"
          />
        </label>

        <label>
          <span className="sr-only">Activity type</span>
          <select
            value={status}
            onChange={resetPageAndSet(setStatus)}
            aria-label="Activity type"
          >
            <option value="all">All activity</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </label>

        <label>
          <span className="sr-only">User</span>
          <select
            value={selectedUser}
            onChange={resetPageAndSet(setSelectedUser)}
            aria-label="User"
          >
            <option value="all">All users</option>
            {users.map((user) => (
              <option key={user} value={user}>{user}</option>
            ))}
          </select>
        </label>

        <label>
          <span className="sr-only">Date range</span>
          <select
            value={timeRange}
            onChange={resetPageAndSet(setTimeRange)}
            aria-label="Date range"
          >
            <option value="week">Last 7 days</option>
            <option value="today">Today</option>
            <option value="month">Last 30 days</option>
            <option value="all">All time</option>
          </select>
        </label>

        <button
          className="admin-action-button admin-recent-activity__export"
          type="button"
          onClick={exportReport}
          disabled={loading || filteredActivities.length === 0}
        >
          <FaDownload aria-hidden="true" />
          Export
        </button>
      </section>

      {error ? (
        <div className="admin-reference-error" role="alert">
          <FaExclamationCircle aria-hidden="true" />
          <span>{error}</span>
          <button type="button" onClick={fetchActivityData} disabled={loading}>
            Try again
          </button>
        </div>
      ) : null}

      <section className="admin-reference-table-card admin-recent-activity__table-card">
        <div className="admin-recent-activity__table-scroll">
          <CommonTable className="hooks-table-compact">
            <thead>
              <tr>
                <th scope="col">Activity</th>
                <th scope="col">Module</th>
                <th scope="col">User</th>
                <th scope="col">Date &amp; time</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5}>
                    <span className="hooks-table-empty" role="status">
                      <FaSpinner aria-hidden="true" />
                      Loading recent activity...
                    </span>
                  </td>
                </tr>
              ) : pageRows.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    {error ? "Activity data could not be loaded." : "No activity matches these filters."}
                  </td>
                </tr>
              ) : (
                pageRows.map((activity, index) => {
                  const isPublished = Boolean(activity?.is_published);
                  const formattedUpdatedAt = formatDateTime(activity?.updated_at);
                  return (
                    <tr key={`${activity?.product_id}-${activity?.updated_at}-${index}`}>
                      <td className="admin-recent-activity__event">
                        Updated{" "}
                        {activity?.product_name || "Unnamed product"}
                        <span className="hooks-table-recent-activity-meta">
                          <time dateTime={activity?.updated_at}>
                            {formattedUpdatedAt}
                          </time>
                        </span>
                      </td>
                      <td>Products</td>
                      <td>{activity?.user_name || "Not assigned"}</td>
                      <td>{formattedUpdatedAt}</td>
                      <td>
                        <span
                          className={`hooks-table-status ${isPublished ? "hooks-table-status-published" : "hooks-table-status-draft"}`}
                        >
                          {isPublished ? (
                            <FaCheckCircle aria-hidden="true" />
                          ) : null}
                          {isPublished ? "Published" : "Draft"}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </CommonTable>
        </div>

        <footer className="admin-reference-pagination">
          <span>
            Showing {firstVisible}-{lastVisible} of {filteredActivities.length} records
            {activities.length >= 100 ? " (latest 100 available)" : ""}
          </span>
          <div className="admin-recent-activity__pagination">
            <button
              type="button"
              aria-label="Previous page"
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              disabled={currentPage <= 1}
            >
              <FaChevronLeft aria-hidden="true" />
            </button>
            {visiblePages.map((visiblePage) => (
              <button
                type="button"
                key={visiblePage}
                className={visiblePage === currentPage ? "is-active" : ""}
                aria-current={visiblePage === currentPage ? "page" : undefined}
                onClick={() => setPage(visiblePage)}
              >
                {visiblePage}
              </button>
            ))}
            {pageCount > 4 ? <span>…</span> : null}
            <button
              type="button"
              aria-label="Next page"
              onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
              disabled={currentPage >= pageCount}
            >
              <FaChevronRight aria-hidden="true" />
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
};

export default RecentPublishActivity;
