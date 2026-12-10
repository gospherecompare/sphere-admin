import React, { useCallback, useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import {
  FaChevronLeft,
  FaChevronRight,
  FaDownload,
  FaExternalLinkAlt,
  FaPlus,
  FaSearch,
  FaSpinner,
} from "react-icons/fa";
import { buildUrl, getAuthToken } from "../../api";
import CommonTable from "../Ui/CommonTable";
import AdminWorkspaceTabs from "../Ui/AdminWorkspaceTabs";
import "./CareerSubmissions.css";

const PAGE_SIZE = 5;
const EXPORT_PAGE_SIZE = 100;
const INDIA_TIME_ZONE = "Asia/Kolkata";
const ROLE_LABELS = { SDE: "MERN Developer" };
const STATUS_OPTIONS = [
  { value: "new", label: "New" },
  { value: "reviewing", label: "Reviewing" },
  { value: "shortlisted", label: "Shortlisted" },
  { value: "closed", label: "Closed" },
];
const EMPTY_COUNTS = {
  all: 0,
  new: 0,
  reviewing: 0,
  shortlisted: 0,
  closed: 0,
};
const DATE_OPTIONS = [
  { value: "all", label: "All dates" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: INDIA_TIME_ZONE,
      }).format(date);
};

const csvCell = (value) => {
  let text = String(value ?? "");
  if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

const CareerSubmissions = () => {
  const [rows, setRows] = useState([]);
  const [roles, setRoles] = useState([]);
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [role, setRole] = useState("all");
  const [days, setDays] = useState("all");
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState("");
  const [errorType, setErrorType] = useState("");

  const getRequestFilters = useCallback(
    () => ({
      q: query.trim(),
      status,
      role,
      days,
    }),
    [days, query, role, status],
  );

  const fetchSubmissions = useCallback(async () => {
    setLoading(true);
    setError("");
    setErrorType("");

    try {
      const token = getAuthToken();
      if (!token) throw new Error("Missing admin token. Please login again.");

      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
        ...getRequestFilters(),
      });
      if (params.get("q") === "") params.delete("q");

      const response = await fetch(
        buildUrl(`/api/admin/career-submissions?${params.toString()}`),
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          data?.message ||
            `Unable to load submissions (HTTP ${response.status})`,
        );
      }

      setRows(Array.isArray(data?.rows) ? data.rows : []);
      setTotal(Number(data?.total) || 0);
      setCounts({ ...EMPTY_COUNTS, ...(data?.counts || {}) });
      setRoles(Array.isArray(data?.roles) ? data.roles : []);
    } catch (fetchError) {
      console.error("Failed to fetch career submissions:", fetchError);
      setRows([]);
      setTotal(0);
      setCounts(EMPTY_COUNTS);
      setRoles([]);
      setError(fetchError?.message || "Failed to load career submissions.");
      setErrorType("load");
    } finally {
      setLoading(false);
    }
  }, [getRequestFilters, page]);

  useEffect(() => {
    fetchSubmissions();
  }, [fetchSubmissions]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const firstVisiblePage =
    totalPages <= 4 || page <= 4 ? 1 : Math.min(page - 1, totalPages - 3);
  const visiblePages = Array.from(
    { length: Math.min(4, totalPages) },
    (_, index) => firstVisiblePage + index,
  );

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const updateStatus = async (submissionId, nextStatus) => {
    setUpdatingId(submissionId);
    setError("");
    setErrorType("");

    try {
      const token = getAuthToken();
      if (!token) throw new Error("Missing admin token. Please login again.");

      const response = await fetch(
        buildUrl(`/api/admin/career-submissions/${submissionId}/status`),
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: nextStatus }),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          data?.message ||
            `Unable to update application status (HTTP ${response.status})`,
        );
      }

      await fetchSubmissions();
    } catch (updateError) {
      console.error("Failed to update career submission status:", updateError);
      setError(updateError?.message || "Failed to update application status.");
      setErrorType("update");
    } finally {
      setUpdatingId(null);
    }
  };

  const exportApplications = async () => {
    setExporting(true);
    setError("");
    setErrorType("");

    try {
      const token = getAuthToken();
      if (!token) throw new Error("Missing admin token. Please login again.");

      const filters = getRequestFilters();
      const exportedRows = [];
      let exportTotal = 0;
      for (let exportPage = 1; ; exportPage += 1) {
        const params = new URLSearchParams({
          page: String(exportPage),
          limit: String(EXPORT_PAGE_SIZE),
          ...filters,
        });
        if (params.get("q") === "") params.delete("q");

        const response = await fetch(
          buildUrl(`/api/admin/career-submissions?${params.toString()}`),
          {
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          },
        );
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            data?.message ||
              `Unable to export applications (HTTP ${response.status})`,
          );
        }

        const batch = Array.isArray(data?.rows) ? data.rows : [];
        exportedRows.push(...batch);
        if (exportPage === 1) exportTotal = Number(data?.total) || 0;
        if (!batch.length || exportedRows.length >= exportTotal) break;
      }

      const columns = [
        ["Candidate", (row) => row.full_name],
        ["Email", (row) => row.email],
        ["Position", (row) => ROLE_LABELS[row.role] || row.role],
        ["Phone", (row) => row.phone_no],
        ["Submitted", (row) => formatDate(row.created_at)],
        [
          "Status",
          (row) =>
            STATUS_OPTIONS.find((option) => option.value === row.status)?.label ||
            row.status,
        ],
      ];
      const csv = [
        columns.map(([label]) => csvCell(label)).join(","),
        ...exportedRows.map((row) =>
          columns.map(([, getValue]) => csvCell(getValue(row))).join(","),
        ),
      ].join("\r\n");
      const blob = new Blob(["\uFEFF", csv], {
        type: "text/csv;charset=utf-8",
      });
      const downloadUrl = URL.createObjectURL(blob);
      const downloadLink = document.createElement("a");
      downloadLink.href = downloadUrl;
      downloadLink.download = "career-submissions.csv";
      downloadLink.click();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0);
    } catch (exportError) {
      console.error("Failed to export career submissions:", exportError);
      setError(exportError?.message || "Failed to export career submissions.");
      setErrorType("export");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="admin-reference-screen admin-reference-submissions career-submissions">
      <header className="admin-reference-heading">
        <div>
          <h1>Website submissions</h1>
          <p>
            Review career applications and contact form submissions.
          </p>
        </div>
        <button
          className="admin-action-button is-primary"
          type="button"
          onClick={exportApplications}
          disabled={loading || exporting || total === 0}
        >
          {exporting ? (
            <FaSpinner className="career-submissions__spinner" aria-hidden="true" />
          ) : (
            <FaPlus aria-hidden="true" />
          )}
          {exporting ? "Exporting..." : "Export submissions"}
        </button>
      </header>

      <AdminWorkspaceTabs group="reports" />

      <nav className="admin-workspace-tabs" aria-label="Submission types">
        <NavLink
          end
          className={({ isActive }) =>
            `admin-workspace-tab${isActive ? " is-active" : ""}`
          }
          to="/reports/career-submissions"
        >
          Career applications ({Number(counts.all || 0).toLocaleString()})
        </NavLink>
        <NavLink
          end
          className={({ isActive }) =>
            `admin-workspace-tab${isActive ? " is-active" : ""}`
          }
          to="/reports/contact-submissions"
        >
          Contact messages
        </NavLink>
      </nav>

      <section className="admin-reference-table-card career-submissions__card">
        <div className="admin-reference-toolbar career-submissions__toolbar">
          <label className="admin-reference-search">
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setPage(1);
                setQuery(event.target.value);
              }}
              placeholder="Search by name, email or role..."
              aria-label="Search career submissions"
            />
          </label>

          <label className="career-submissions__filter">
            <span>Role</span>
            <select
              value={role}
              onChange={(event) => {
                setPage(1);
                setRole(event.target.value);
              }}
              aria-label="Filter by role"
            >
              <option value="all">All roles</option>
              {roles.map((value) => (
                <option key={value} value={value}>
                  {ROLE_LABELS[value] || value}
                </option>
              ))}
            </select>
          </label>

          <label className="career-submissions__filter">
            <span>Submission status</span>
            <select
              value={status}
              onChange={(event) => {
                setPage(1);
                setStatus(event.target.value);
              }}
              aria-label="Filter by status"
            >
              <option value="all">All statuses</option>
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="career-submissions__filter">
            <span>Date submitted</span>
            <select
              value={days}
              onChange={(event) => {
                setPage(1);
                setDays(event.target.value);
              }}
              aria-label="Filter by submission date"
            >
              {DATE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <button
            className="career-submissions__toolbar-export"
            type="button"
            onClick={exportApplications}
            disabled={loading || exporting || total === 0}
          >
            <FaDownload aria-hidden="true" />
            Export
          </button>
        </div>

        {error ? (
          <div className="admin-reference-error" role="alert">
            <p>{error}</p>
            {errorType === "load" ? (
              <button type="button" onClick={fetchSubmissions}>
                Try again
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="admin-reference-table-scroll">
          <CommonTable className="hooks-table-compact career-submissions__table">
            <thead>
              <tr>
                <th scope="col">Candidate</th>
                <th scope="col">Email</th>
                <th scope="col">Position</th>
                <th scope="col">Phone</th>
                <th scope="col">Submitted</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7}>
                    <span className="career-submissions__loading" role="status">
                      <FaSpinner
                        className="career-submissions__spinner"
                        aria-hidden="true"
                      />
                      Loading applications...
                    </span>
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    {error
                      ? "Applications could not be loaded."
                      : "No career applications found."}
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <span className="hooks-table-career-candidate">
                        {row.full_name || "-"}
                      </span>
                      {row.email ? (
                        <a
                          className="hooks-table-career-mobile-email"
                          href={`mailto:${row.email}`}
                          title={row.email}
                        >
                          {row.email}
                        </a>
                      ) : (
                        <span className="hooks-table-career-mobile-email">-</span>
                      )}
                    </td>
                    <td>
                      {row.email ? (
                        <a href={`mailto:${row.email}`}>{row.email}</a>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td>
                      <span className="hooks-table-career-position">
                        {ROLE_LABELS[row.role] || row.role || "-"}
                      </span>
                      <small
                        className="hooks-table-career-mobile-meta"
                        title={`Phone ${row.phone_no || "unavailable"} · Submitted ${formatDate(row.created_at)}`}
                      >
                        <span>{row.phone_no || "Phone unavailable"}</span>
                        <span>Submitted {formatDate(row.created_at)}</span>
                      </small>
                    </td>
                    <td>{row.phone_no || "-"}</td>
                    <td>{formatDate(row.created_at)}</td>
                    <td>
                      <label
                        className={`hooks-table-career-status hooks-table-career-status--${row.status || "new"}`}
                      >
                        <span className="hooks-table-career-status-dot" />
                        <select
                          value={row.status || "new"}
                          onChange={(event) =>
                            updateStatus(row.id, event.target.value)
                          }
                          disabled={updatingId === row.id}
                          aria-label={`Change status for ${row.full_name || "candidate"}`}
                        >
                          {STATUS_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </td>
                    <td>
                      {row.email ? (
                        <a
                          className="hooks-table-career-action"
                          href={`mailto:${row.email}`}
                          aria-label={`Email ${row.full_name || "candidate"}`}
                          title="Email candidate"
                        >
                          <FaExternalLinkAlt aria-hidden="true" />
                        </a>
                      ) : (
                        "-"
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </CommonTable>
        </div>

        <footer className="admin-reference-pagination">
          <span>
            {total === 0
              ? "No applications"
              : `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(
                  page * PAGE_SIZE,
                  total,
                )} of ${total.toLocaleString()}`}
          </span>
          <div className="admin-reference-pagination-controls">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={loading || page <= 1}
              aria-label="Previous page"
            >
              <FaChevronLeft aria-hidden="true" />
            </button>
            {visiblePages.map((pageNumber) => (
              <button
                key={pageNumber}
                className={pageNumber === page ? "is-active" : ""}
                type="button"
                onClick={() => setPage(pageNumber)}
                disabled={loading}
                aria-label={`Page ${pageNumber}`}
                aria-current={pageNumber === page ? "page" : undefined}
              >
                {pageNumber}
              </button>
            ))}
            {visiblePages[visiblePages.length - 1] < totalPages ? (
              <span aria-hidden="true">…</span>
            ) : null}
            <button
              type="button"
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
              disabled={loading || page >= totalPages}
              aria-label="Next page"
            >
              <FaChevronRight aria-hidden="true" />
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
};

export default CareerSubmissions;
