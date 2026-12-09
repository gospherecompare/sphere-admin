import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaCheckCircle,
  FaCog,
  FaDownload,
  FaEdit,
  FaExclamationTriangle,
  FaMicrochip,
  FaPlus,
  FaSearch,
  FaTrash,
} from "react-icons/fa";
import Cookies from "js-cookie";
import { buildUrl } from "../api";
import { requestDeleteApproval } from "../utils/deleteApproval";
import CommonTable from "./Ui/CommonTable";
import "./SpecMangement.css";

const FIELD_KEYS = ["ram", "storage", "product_type"];
const CATEGORY_TABS = [
  { label: "All groups", value: "all" },
  { label: "Smartphones", value: "smartphone" },
  { label: "Laptops", value: "desktop/laptop" },
  { label: "TVs", value: "tv" },
  { label: "Audio", value: "audio" },
];

const categoryKey = (value) => {
  const normalized = String(value || "").trim().toLowerCase();
  if (!normalized) return "unassigned";
  if (normalized.includes("phone")) return "smartphone";
  if (normalized.includes("laptop") || normalized.includes("desktop")) {
    return "desktop/laptop";
  }
  if (normalized.includes("tv") || normalized.includes("television")) return "tv";
  if (normalized.includes("audio")) return "audio";
  return normalized;
};

const categoryLabel = (value) => {
  const key = categoryKey(value);
  if (key === "smartphone") return "Smartphones";
  if (key === "desktop/laptop") return "Laptops";
  if (key === "tv") return "TVs";
  if (key === "audio") return "Audio";
  if (key === "unassigned") return "Unassigned";
  return String(value || "").replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const rowStatus = (spec) => {
  const status = String(spec.status || "").toLowerCase();
  if (["review", "needs review", "pending"].includes(status)) return "review";
  if (!spec.ram || !spec.storage) return "review";
  return "active";
};

const formatUpdatedDate = (spec) => {
  const value = spec.updated_at || spec.updatedAt || spec.created_at || spec.createdAt;
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

const SpecificationsManager = () => {
  const [specs, setSpecs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [fieldFilter, setFieldFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [toast, setToast] = useState(null);
  const [formData, setFormData] = useState({ id: "", ram: "", storage: "", long: "" });
  const [deleteId, setDeleteId] = useState(null);
  const itemsPerPage = 5;

  const showToast = (title, message, type = "success") => {
    setToast({ title, message, type });
    window.setTimeout(() => setToast(null), 3000);
  };

  const fetchSpecs = async () => {
    setLoading(true);
    try {
      const token = Cookies.get("authToken");
      const response = await fetch(buildUrl("/api/ram-storage-config"), {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
          "Content-Type": "application/json",
        },
      });
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();
      const rows = Array.isArray(data.data) ? data.data : [];
      setSpecs(rows);
    } catch (error) {
      console.error("Error fetching specifications:", error);
      showToast("Error", "Failed to load specifications", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSpecs();
  }, []);

  const filteredSpecs = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return specs.filter((spec) => {
      const matchesQuery = !query || [spec.id, spec.ram, spec.storage, spec.long, spec.product_type]
        .some((value) => String(value || "").toLowerCase().includes(query));
      const matchesCategory = categoryFilter === "all" || categoryKey(spec.product_type || spec.long) === categoryFilter;
      const matchesField = fieldFilter === "all" || Boolean(spec[fieldFilter] || (fieldFilter === "product_type" && spec.long));
      const matchesStatus = statusFilter === "all" || rowStatus(spec) === statusFilter;
      return matchesQuery && matchesCategory && matchesField && matchesStatus;
    });
  }, [specs, searchTerm, categoryFilter, fieldFilter, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, categoryFilter, fieldFilter, statusFilter]);

  const fieldCount = specs.reduce(
    (total, spec) => total + FIELD_KEYS.filter((key) => spec[key] || (key === "product_type" && spec.long)).length,
    0,
  );
  const categoryCount = new Set(
    specs.map((spec) => categoryKey(spec.product_type || spec.long)).filter((category) => category !== "unassigned"),
  ).size;
  const reviewCount = specs.filter((spec) => rowStatus(spec) === "review").length;
  const stats = [
    { label: "Spec groups", value: specs.length, icon: <FaMicrochip />, tone: "blue", trend: "—" },
    { label: "Fields", value: fieldCount, icon: <FaCheckCircle />, tone: "green", trend: "—" },
    { label: "Categories", value: categoryCount, icon: <FaCog />, tone: "orange", trend: "—" },
    { label: "Needs review", value: reviewCount, icon: <FaExclamationTriangle />, tone: "purple", trend: "—" },
  ];

  const totalPages = Math.max(1, Math.ceil(filteredSpecs.length / itemsPerPage));
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, filteredSpecs.length);
  const currentItems = filteredSpecs.slice(startIndex, endIndex);
  const visiblePageStart = Math.min(Math.max(currentPage - 1, 1), Math.max(totalPages - 3, 1));
  const visiblePages = Array.from({ length: Math.min(4, totalPages) }, (_, index) => visiblePageStart + index);
  const categoryOptions = Array.from(new Map(
    specs.map((spec) => {
      const value = categoryKey(spec.product_type || spec.long);
      return [value, { value, label: categoryLabel(spec.product_type || spec.long) }];
    }),
  ).values());

  const resetForm = () => setFormData({ id: "", ram: "", storage: "", long: "" });

  const openAddModal = () => {
    resetForm();
    setShowModal(true);
  };

  const openEditModal = (spec) => {
    setFormData({
      id: spec.id,
      ram: spec.ram || "",
      storage: spec.storage || "",
      long: spec.product_type || spec.long || "",
    });
    setShowModal(true);
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
  };

  const saveSpec = async () => {
    const ram = formData.ram.trim();
    const storage = formData.storage.trim();
    if (!ram || !storage) {
      showToast("Validation error", "RAM and storage are required.", "error");
      return;
    }

    const editing = Boolean(formData.id);
    const token = Cookies.get("authToken");
    try {
      const response = await fetch(
        buildUrl(editing ? `/api/ram-storage-config/${formData.id}` : "/api/ram-storage-config"),
        {
          method: editing ? "PUT" : "POST",
          headers: {
            Authorization: token ? `Bearer ${token}` : "",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ ram, storage, product_type: formData.long.trim() || null }),
        },
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || result.error || `HTTP error! status: ${response.status}`);
      showToast("Success", editing ? "Specification updated successfully" : "Specification created successfully");
      setShowModal(false);
      resetForm();
      await fetchSpecs();
    } catch (error) {
      console.error("Error saving specification:", error);
      showToast("Error", error.message || "Failed to save specification", "error");
    }
  };

  const openDeleteModal = (id) => {
    setDeleteId(id);
    setShowDeleteModal(true);
  };

  const deleteSpec = async () => {
    if (!deleteId) return;
    const approval = requestDeleteApproval({
      itemName: `specification ${deleteId}`,
      itemLabel: "specification",
    });
    if (!approval) return;
    if (approval.error) {
      showToast("Delete blocked", approval.error, "error");
      return;
    }

    try {
      const token = Cookies.get("authToken");
      const response = await fetch(buildUrl(`/api/specs/${deleteId}`), {
        method: "DELETE",
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(approval),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || result.error || `HTTP error! status: ${response.status}`);
      showToast("Success", "Specification deleted successfully");
      setShowDeleteModal(false);
      setDeleteId(null);
      await fetchSpecs();
    } catch (error) {
      console.error("Error deleting specification:", error);
      showToast("Error", error.message || "Failed to delete specification", "error");
    }
  };

  const exportSpecs = () => {
    const cell = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const csvRows = [
      ["Specification group", "Category", "RAM", "Storage", "Product type", "Fields", "Required fields", "Status"],
      ...filteredSpecs.map((spec) => [
        `${spec.ram || ""} RAM / ${spec.storage || ""} Storage`,
        categoryLabel(spec.product_type || spec.long),
        spec.ram,
        spec.storage,
        spec.product_type || spec.long,
        FIELD_KEYS.filter((key) => spec[key] || (key === "product_type" && spec.long)).length,
        Number(Boolean(spec.ram)) + Number(Boolean(spec.storage)),
        rowStatus(spec) === "review" ? "Needs review" : "Active",
      ]),
    ];
    const blob = new Blob([csvRows.map((row) => row.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "MobilesX_Specifications.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(url);
  };

  const Toast = () => {
    if (!toast) return null;
    const icon = toast.type === "success" ? <FaCheckCircle /> : <FaExclamationTriangle />;
    return (
      <div className={`spec-manager-toast is-${toast.type}`} role="status" aria-live="polite">
        <span>{icon}</span>
        <div><strong>{toast.title}</strong><small>{toast.message}</small></div>
      </div>
    );
  };

  return (
    <div className="admin-inventory-page spec-manager-page">
      <Toast />

      <header className="admin-inventory-heading spec-manager-heading">
        <div className="admin-inventory-heading-copy">
          <h1>Specifications manager</h1>
          <p>Maintain reusable specification groups and field definitions for product categories.</p>
        </div>
        <button className="admin-inventory-primary-button" type="button" onClick={openAddModal}>
          <FaPlus aria-hidden="true" /> Create specification
        </button>
      </header>

      <section className="admin-inventory-stat-grid spec-manager-stats" aria-label="Specification summary">
        {stats.map((stat) => (
          <article className="admin-inventory-stat-card spec-manager-stat-card" key={stat.label}>
            <span className={`admin-inventory-stat-icon is-${stat.tone}`}>{stat.icon}</span>
            <span className="admin-inventory-stat-copy">
              <span>{stat.value.toLocaleString()}</span>
              <small>{stat.label}</small>
            </span>
            <small className="spec-manager-stat-trend">{stat.trend}</small>
          </article>
        ))}
      </section>

      <nav className="admin-inventory-tools-nav spec-manager-tools-nav" aria-label="Specification management">
        <Link className="is-active" to="/specifications-manager" aria-current="page">Specification Manager</Link>
        <Link to="/specifications/categories">Categories</Link>
        <Link to="/specifications/memory-storage/configurations">Memory &amp; Storage</Link>
        <Link to="/specifications/brands">Brands</Link>
        <Link to="/specifications/store">Stores</Link>
      </nav>

      <nav className="admin-inventory-status-nav spec-manager-category-nav" aria-label="Filter by product category">
        {CATEGORY_TABS.map((category) => (
          <button
            key={category.value}
            className={categoryFilter === category.value ? "is-active" : ""}
            type="button"
            aria-pressed={categoryFilter === category.value}
            onClick={() => setCategoryFilter(category.value)}
          >
            {category.label}
          </button>
        ))}
      </nav>

      <section className="admin-inventory-controls spec-manager-controls">
        <div className="admin-inventory-filter-row">
          <label className="admin-inventory-search">
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search by specification or field..."
              aria-label="Search specifications"
            />
          </label>
          <select className="admin-inventory-select" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} aria-label="Filter by category">
            <option value="all">Category: All</option>
            {categoryOptions.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}
          </select>
          <select className="admin-inventory-select" value={fieldFilter} onChange={(event) => setFieldFilter(event.target.value)} aria-label="Filter by field type">
            <option value="all">Field type: All</option>
            <option value="ram">RAM</option>
            <option value="storage">Storage</option>
            <option value="product_type">Product type</option>
          </select>
          <select className="admin-inventory-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status">
            <option value="all">Status: All</option>
            <option value="active">Active</option>
            <option value="review">Needs review</option>
          </select>
          <button className="admin-inventory-export-button" type="button" onClick={exportSpecs}>
            <FaDownload aria-hidden="true" /> Export
          </button>
        </div>
      </section>

      <section className="admin-inventory-table-panel spec-manager-table-panel" aria-label="Specification groups">
        <div className="admin-inventory-table-scroll spec-manager-table-scroll">
          <CommonTable className="hooks-table-compact">
            <thead>
              <tr>
                <th scope="col">Specification group</th>
                <th scope="col">Category</th>
                <th scope="col">Fields</th>
                <th scope="col">Required fields</th>
                <th scope="col">Last updated</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7"><div className="admin-inventory-empty"><span>Loading specifications...</span></div></td></tr>
              ) : currentItems.length ? currentItems.map((spec) => {
                const fields = FIELD_KEYS.filter((key) => spec[key] || (key === "product_type" && spec.long)).length;
                const status = rowStatus(spec);
                return (
                  <tr key={spec.id}>
                    <td>
                      <div className="spec-manager-group-cell">
                        <strong>{spec.ram || "—"} RAM / {spec.storage || "—"} Storage</strong>
                        <small>{spec.product_type || spec.long || `Specification #${spec.id}`}</small>
                      </div>
                    </td>
                    <td><span className="hooks-table-badge hooks-table-badge-blue">{categoryLabel(spec.product_type || spec.long)}</span></td>
                    <td>{fields}</td>
                    <td>{Number(Boolean(spec.ram)) + Number(Boolean(spec.storage))}</td>
                    <td>{formatUpdatedDate(spec)}</td>
                    <td><span className={`spec-manager-status ${status === "review" ? "is-review" : "is-active"}`}>{status === "review" ? "Needs review" : "Active"}</span></td>
                    <td>
                      <div className="hooks-table-actions">
                        <button type="button" title="Edit specification" aria-label={`Edit specification ${spec.id}`} onClick={() => openEditModal(spec)}><FaEdit /></button>
                        <button type="button" className="hooks-table-action-danger" title="Delete specification" aria-label={`Delete specification ${spec.id}`} onClick={() => openDeleteModal(spec.id)}><FaTrash /></button>
                      </div>
                    </td>
                  </tr>
                );
              }) : (
                <tr><td colSpan="7"><div className="admin-inventory-empty"><strong>No specifications found</strong><span>Try changing the filters or create a specification.</span></div></td></tr>
              )}
            </tbody>
          </CommonTable>
        </div>

        <footer className="admin-inventory-table-footer">
          <span>Showing {filteredSpecs.length ? startIndex + 1 : 0}–{endIndex} of {filteredSpecs.length.toLocaleString()} records</span>
          <div className="admin-inventory-pagination-buttons">
            <button type="button" onClick={() => setCurrentPage((page) => Math.max(page - 1, 1))} disabled={currentPage === 1} aria-label="Previous page">‹</button>
            {visiblePages.map((page) => (
              <button key={page} type="button" className={currentPage === page ? "is-active" : ""} aria-current={currentPage === page ? "page" : undefined} onClick={() => setCurrentPage(page)}>{page}</button>
            ))}
            {totalPages > 4 ? <><span>…</span><button type="button" onClick={() => setCurrentPage(totalPages)}>{totalPages}</button></> : null}
            <button type="button" onClick={() => setCurrentPage((page) => Math.min(page + 1, totalPages))} disabled={currentPage === totalPages} aria-label="Next page">›</button>
          </div>
        </footer>
      </section>

      {showModal ? (
        <div className="spec-manager-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowModal(false); }}>
          <section className="spec-manager-modal" role="dialog" aria-modal="true" aria-labelledby="spec-manager-modal-title">
            <header>
              <span className="spec-manager-modal-icon"><FaCog /></span>
              <div><h2 id="spec-manager-modal-title">{formData.id ? "Edit specification" : "Create specification"}</h2><p>Set the RAM, storage, and product category values.</p></div>
            </header>
            <div className="spec-manager-form-grid">
              <label>RAM (GB)<input type="text" name="ram" value={formData.ram} onChange={handleFormChange} placeholder="e.g. 8 GB" /></label>
              <label>Storage (GB)<input type="text" name="storage" value={formData.storage} onChange={handleFormChange} placeholder="e.g. 256 GB" /></label>
              <label className="spec-manager-form-wide">Product category<input type="text" name="long" value={formData.long} onChange={handleFormChange} placeholder="e.g. Smartphones" /></label>
            </div>
            <footer>
              <button className="admin-inventory-secondary-button" type="button" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="admin-inventory-primary-button" type="button" onClick={saveSpec}>{formData.id ? "Save changes" : "Create specification"}</button>
            </footer>
          </section>
        </div>
      ) : null}

      {showDeleteModal ? (
        <div className="spec-manager-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowDeleteModal(false); }}>
          <section className="spec-manager-modal spec-manager-delete-modal" role="dialog" aria-modal="true" aria-labelledby="spec-manager-delete-title">
            <header>
              <span className="spec-manager-modal-icon is-warning"><FaExclamationTriangle /></span>
              <div><h2 id="spec-manager-delete-title">Delete specification</h2><p>This action cannot be undone.</p></div>
            </header>
            <footer>
              <button className="admin-inventory-secondary-button" type="button" onClick={() => setShowDeleteModal(false)}>Cancel</button>
              <button className="spec-manager-delete-button" type="button" onClick={deleteSpec}><FaTrash /> Delete specification</button>
            </footer>
          </section>
        </div>
      ) : null}
    </div>
  );
};

export default SpecificationsManager;
