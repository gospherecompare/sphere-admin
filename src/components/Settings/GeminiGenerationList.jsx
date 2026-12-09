import React, { useCallback, useEffect, useState } from "react";
import { FaDownload, FaExternalLinkAlt } from "react-icons/fa";
import { Link } from "react-router-dom";
import { buildUrl, getAuthToken } from "../../api";
import AdminWorkspaceTabs from "../Ui/AdminWorkspaceTabs";
import CommonTable from "../Ui/CommonTable";

const PAGE_SIZE = 5;

const authHeaders = () => {
  const token = getAuthToken();
  return {
    Authorization: token ? `Bearer ${token}` : "",
    "Content-Type": "application/json",
  };
};

const formatDate = (value) => {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
};

const normalizeGenerationStatus = (value) => {
  const normalized = String(value ?? "not_created")
    .trim()
    .toLowerCase();

  if (["success", "completed", "generated"].includes(normalized)) {
    return "generated";
  }
  if (["processing", "pending", "generating"].includes(normalized)) {
    return "pending";
  }
  if (["waiting_for_data", "waiting-for-data", "waiting"].includes(normalized)) {
    return "waiting_for_data";
  }
  if (["failed", "failure", "error"].includes(normalized)) {
    return "failed";
  }
  if (normalized === "disabled") return "disabled";
  if (
    ["not_created", "not created", "not-generated", "not generated", "empty", "null"].includes(
      normalized,
    )
  ) {
    return "not_created";
  }
  return normalized || "not_created";
};

const getGenerationStatusMeta = (value) => {
  const status = normalizeGenerationStatus(value);
  const metadata = {
    generated: ["Completed", "generated"],
    pending: ["Pending", "pending"],
    waiting_for_data: ["Waiting for data", "waiting"],
    failed: ["Failed", "failed"],
    disabled: ["Disabled", "neutral"],
    not_created: ["Not generated", "neutral"],
  };
  const [label, tone] = metadata[status] || ["Not generated", "neutral"];
  return {
    label,
    className: `hooks-table-ai-status hooks-table-ai-status--${tone}`,
  };
};

const formatGenerationType = (value, entityType) => {
  const type = String(value || "").trim().toLowerCase();
  const knownTypes = {
    key_highlights: "Key highlights",
    news_draft: "News draft",
    product_summary: "Product summary",
    blog_summary: "News summary",
  };
  if (type === "summary") {
    return entityType === "blog" ? "News summary" : "Product summary";
  }
  if (knownTypes[type]) return knownTypes[type];
  return type
    ? type.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
    : "—";
};

const escapeCsvValue = (value) =>
  `"${String(value ?? "").replace(/"/g, '""')}"`;

const getPageNumbers = (currentPage, totalPages) => {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const firstPage = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
  return Array.from({ length: 5 }, (_, index) => firstPage + index);
};

export default function GeminiGenerationList() {
  const [items, setItems] = useState([]);
  const [contentTypes, setContentTypes] = useState([]);
  const [models, setModels] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [contentTypeFilter, setContentTypeFilter] = useState("all");
  const [modelFilter, setModelFilter] = useState("all");
  const [page, setPage] = useState(1);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String((page - 1) * PAGE_SIZE),
        content_type: contentTypeFilter,
      });
      if (searchTerm.trim()) params.set("search", searchTerm.trim());
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (modelFilter !== "all") params.set("model", modelFilter);

      const response = await fetch(
        buildUrl(`/api/admin/ai/history?${params.toString()}`),
        { headers: authHeaders() },
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to load generation history");
      }

      setItems(Array.isArray(data.items) ? data.items : []);
      setContentTypes(Array.isArray(data.contentTypes) ? data.contentTypes : []);
      setModels(Array.isArray(data.models) ? data.models : []);
      setTotalCount(Number(data.total) || 0);
    } catch (error) {
      console.error("Failed to load generation history", error);
      setItems([]);
      setTotalCount(0);
    } finally {
      setLoading(false);
    }
  }, [contentTypeFilter, modelFilter, page, searchTerm, statusFilter]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageNumbers = getPageNumbers(currentPage, totalPages);
  const firstRow = totalCount ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const lastRow = Math.min(currentPage * PAGE_SIZE, totalCount);

  const exportCurrentPage = () => {
    const headers = ["Generation", "Type", "Model", "Created by", "Created", "Status"];
    const rows = items.map((item) => [
      item.entity_name || `${item.entity_type || "Entry"} #${item.entity_id}`,
      formatGenerationType(item.content_type, item.entity_type),
      item.model || "",
      item.created_by_name || item.created_by_email || "",
      formatDate(item.created_at || item.generated_at),
      getGenerationStatusMeta(item.status).label,
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsvValue).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `gemini-generations-page-${currentPage}.csv`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <section className="admin-gemini-page admin-gemini-generations">
      <div className="admin-gemini-layout">
        <header className="admin-gemini-header">
          <div className="admin-gemini-header__inner">
            <div className="admin-gemini-title-copy">
              <h1>AI generation history</h1>
              <p className="admin-gemini-description">
                Review generated summaries and content, inspect outcomes and reopen records.
              </p>
            </div>
            <div className="admin-gemini-header__actions">
              <Link
                to="/settings/gemini/create"
                className="admin-gemini-button admin-gemini-button--primary"
              >
                New generation
              </Link>
            </div>
          </div>
        </header>

        <AdminWorkspaceTabs group="gemini" />

        <section className="admin-gemini-history-panel">
          <div className="admin-gemini-toolbar">
            <div className="admin-gemini-filter-grid">
              <div className="admin-gemini-search">
                <input
                  value={searchTerm}
                  onChange={(event) => {
                    setSearchTerm(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Search by name, model or ID..."
                />
                <span className="admin-gemini-search__icon" aria-hidden="true">
                  ⌕
                </span>
              </div>

              <select
                aria-label="Filter by generation type"
                value={contentTypeFilter}
                onChange={(event) => {
                  setContentTypeFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All generation types</option>
                {contentTypes.map((type) => (
                  <option key={type} value={type}>
                    {formatGenerationType(type)}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All statuses</option>
                <option value="generated">Completed</option>
                <option value="pending">Pending</option>
                <option value="waiting_for_data">Waiting for data</option>
                <option value="failed">Failed</option>
              </select>

              <select
                aria-label="Filter by model"
                value={modelFilter}
                onChange={(event) => {
                  setModelFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All models</option>
                {models.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={exportCurrentPage}
                className="admin-gemini-button admin-gemini-button--secondary admin-gemini-export"
                title="Export the visible page as CSV"
              >
                <FaDownload aria-hidden="true" />
                Export
              </button>
            </div>
          </div>

          {loading ? (
            <div className="admin-gemini-loading">Loading generation history...</div>
          ) : (
            <>
              <div className="admin-gemini-table-scroll">
                <CommonTable className="hooks-table-compact">
                  <thead>
                    <tr>
                      <th>Generation</th>
                      <th>Type</th>
                      <th>Model</th>
                      <th>Created by</th>
                      <th>Created</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.length ? (
                      items.map((item) => {
                        const status = getGenerationStatusMeta(item.status);
                        return (
                          <tr key={item.id}>
                            <td>
                              <div className="hooks-table-product-copy">
                                <p className="hooks-table-product-name">
                                  {item.entity_name ||
                                    `${item.entity_type || "Entry"} #${item.entity_id}`}
                                </p>
                              </div>
                            </td>
                            <td>{formatGenerationType(item.content_type, item.entity_type)}</td>
                            <td>{item.model || "—"}</td>
                            <td>{item.created_by_name || item.created_by_email || "—"}</td>
                            <td>{formatDate(item.created_at || item.generated_at)}</td>
                            <td>
                              <span className={status.className}>{status.label}</span>
                            </td>
                            <td>
                              <div className="hooks-table-actions">
                                <Link
                                  to={`/settings/gemini/generations/${item.id}`}
                                  className="hooks-table-action-link"
                                  aria-label={`View ${item.entity_name || "generation"}`}
                                  title="View generation"
                                >
                                  <FaExternalLinkAlt aria-hidden="true" />
                                </Link>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={7}>
                          <div className="hooks-table-empty">
                            No generations found. Try adjusting your search or filters.
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </CommonTable>
              </div>

              <div className="admin-gemini-pagination">
                <span>
                  Showing {firstRow}–{lastRow} of {totalCount.toLocaleString()} records
                </span>
                <div className="admin-gemini-pagination__controls">
                  <button
                    type="button"
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    disabled={currentPage <= 1}
                    className="admin-gemini-pagination__button"
                    aria-label="Previous page"
                  >
                    ‹
                  </button>
                  {pageNumbers.map((pageNumber) => (
                    <button
                      key={pageNumber}
                      type="button"
                      onClick={() => setPage(pageNumber)}
                      className={`admin-gemini-pagination__current ${
                        pageNumber === currentPage ? "is-active" : ""
                      }`}
                      aria-current={pageNumber === currentPage ? "page" : undefined}
                    >
                      {pageNumber}
                    </button>
                  ))}
                  {currentPage < totalPages - 2 && <span className="admin-gemini-pagination__ellipsis">…</span>}
                  {currentPage < totalPages - 2 && (
                    <button
                      type="button"
                      onClick={() => setPage(totalPages)}
                      className="admin-gemini-pagination__current"
                    >
                      {totalPages}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                    disabled={currentPage >= totalPages}
                    className="admin-gemini-pagination__button"
                    aria-label="Next page"
                  >
                    ›
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </section>
  );
}
