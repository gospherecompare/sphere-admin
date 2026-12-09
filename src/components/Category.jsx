import CommonTable from "./Ui/CommonTable";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FaCheckCircle,
  FaChevronLeft,
  FaChevronRight,
  FaEdit,
  FaExclamationCircle,
  FaFilter,
  FaHome,
  FaLaptop,
  FaLayerGroup,
  FaMobile,
  FaNetworkWired,
  FaPlus,
  FaSave,
  FaSearch,
  FaSpinner,
  FaSyncAlt,
  FaTimes,
  FaTrash,
} from "react-icons/fa";
import { useNavigate, useParams } from "react-router-dom";
import Cookies from "js-cookie";
import CountUp from "react-countup";
import { buildUrl } from "../api";
import { requestDeleteApproval } from "../utils/deleteApproval";
import AdminWorkspaceTabs from "./Ui/AdminWorkspaceTabs";
import "./Category.css";

const EMPTY_FORM = {
  name: "",
  type: "smartphone",
  description: "",
};

const ITEMS_PER_PAGE_OPTIONS = [10, 20, 50];

const PRODUCT_TYPES = [
  { value: "smartphone", label: "Smartphone", icon: FaMobile },
  { value: "laptop", label: "Laptop", icon: FaLaptop },
  { value: "homeappliance", label: "Home Appliance", icon: FaHome },
  { value: "network", label: "Network", icon: FaNetworkWired },
];

const TYPE_META = {
  smartphone: {
    label: "Smartphone",
    Icon: FaMobile,
    statIconClassName: "bg-blue-50 text-blue-600",
    badgeClassName:
      "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-100",
    dotClassName: "bg-blue-500",
  },
  laptop: {
    label: "Laptop",
    Icon: FaLaptop,
    statIconClassName: "bg-violet-50 text-violet-600",
    badgeClassName:
      "bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-100",
    dotClassName: "bg-violet-500",
  },
  homeappliance: {
    label: "Home Appliance",
    Icon: FaHome,
    statIconClassName: "bg-emerald-50 text-emerald-600",
    badgeClassName:
      "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-100",
    dotClassName: "bg-emerald-500",
  },
  network: {
    label: "Network",
    Icon: FaNetworkWired,
    statIconClassName: "bg-amber-50 text-amber-600",
    badgeClassName:
      "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-100",
    dotClassName: "bg-amber-500",
  },
  default: {
    label: "Category",
    Icon: FaLayerGroup,
    statIconClassName: "bg-violet-50 text-violet-600",
    badgeClassName:
      "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200",
    dotClassName: "bg-slate-500",
  },
};

const PAGE_CLASS =
  "mx-auto w-full max-w-[1720px] space-y-4 bg-[radial-gradient(circle_at_top,rgba(76,53,242,0.035),transparent_28%),linear-gradient(180deg,#ffffff_0%,#fcfdff_100%)] px-2 py-3 sm:px-3 md:px-4";

const CARD_CLASS =
  "overflow-hidden rounded-md border border-slate-200 bg-white shadow-none";

const SECTION_HEADER_CLASS = "border-b border-slate-200 bg-white px-3 py-4 sm:px-4";

const flatFieldClassName =
  "h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#4C35F2] focus:bg-white focus:ring-0 disabled:cursor-not-allowed disabled:bg-slate-50";

const secondaryButtonClassName =
  "inline-flex h-11 items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60";

const primaryButtonClassName =
  "inline-flex h-11 items-center justify-center gap-2 rounded-md border border-[#4C35F2] bg-[#4C35F2] px-4 text-sm font-semibold text-white transition hover:bg-[#3E29DE] disabled:cursor-not-allowed disabled:opacity-60";

const rowActionButtonClassName =
  "inline-flex h-10 items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-none transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-60";

const dangerActionButtonClassName =
  "inline-flex h-10 items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-none transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-60";

const normalizeText = (value) =>
  value === null || value === undefined ? "" : String(value).trim();

const getCategoryId = (category = {}) =>
  normalizeText(
    category.id ||
      category._id ||
      category.category_id ||
      category.categoryId ||
      category.slug,
  );

const normalizeCategory = (category = {}) => {
  const type = normalizeText(category.product_type || category.type) || "smartphone";

  return {
    ...category,
    id:
      getCategoryId(category) ||
      `${type}-${normalizeText(category.name).toLowerCase().replace(/\s+/g, "-")}`,
    name: normalizeText(category.name) || "Untitled Category",
    type,
    description: normalizeText(category.description),
    created_at:
      category.created_at ||
      category.createdAt ||
      category.updated_at ||
      category.updatedAt ||
      "",
  };
};

const formatDateTime = (value) => {
  if (!value) return "Not available";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const buildPageNumbers = (currentPage, totalPages) => {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  if (currentPage <= 3) return [1, 2, 3, 4, 5];
  if (currentPage >= totalPages - 2) {
    return Array.from({ length: 5 }, (_, index) => totalPages - 4 + index);
  }

  return Array.from({ length: 5 }, (_, index) => currentPage - 2 + index);
};

const getTypeMeta = (type) => TYPE_META[type] || TYPE_META.default;

const FormFields = ({ formData, onChange, disabled = false }) => (
  <div className="admin-reference-category-form-fields">
    <div className="admin-reference-category-form-field">
      <label >
        Category name <span >*</span>
      </label>
      <input
        type="text"
        name="name"
        value={formData.name}
        onChange={onChange}
        disabled={disabled}
        placeholder="Enter category name"
        className="admin-reference-category-input"
      />
    </div>

    <div className="admin-reference-category-form-field">
      <label >
        Product Type <span >*</span>
      </label>
      <select
        name="type"
        value={formData.type}
        onChange={onChange}
        disabled={disabled}
        className="admin-reference-category-input"
      >
        {PRODUCT_TYPES.map((type) => (
          <option key={type.value} value={type.value}>
            {type.label}
          </option>
        ))}
      </select>
    </div>

    <div className="admin-reference-category-form-field">
      <label >
        Description
      </label>
      <textarea
        name="description"
        value={formData.description}
        onChange={onChange}
        disabled={disabled}
        placeholder="Enter description (optional)"
        rows={3}
        className="admin-reference-category-input"
      />
    </div>
  </div>
);

const Toasts = ({ toasts, onDismiss }) => (
  <div className="admin-reference-toasts" aria-live="polite">
    {toasts.map((toast) => (
      <div
        key={toast.id}
        className={`admin-reference-toast is-${toast.type}`}
      >
        <div

        >
          {toast.type === "success" ? (
            <FaCheckCircle  />
          ) : (
            <FaExclamationCircle  />
          )}
        </div>
        <div >
          <p >{toast.title}</p>
          <p >{toast.message}</p>
        </div>
        <button
          type="button"
          onClick={() => onDismiss(toast.id)}

        >
          <FaTimes  />
        </button>
      </div>
    ))}
  </div>
);

const StatCard = ({ icon: Icon, label, value, helper, iconClassName, dotClassName }) => (
  <div className="admin-reference-category-stat">
    <div className="admin-reference-category-stat-content">
      <div>
        <p >{label}</p>
        <p >
          <CountUp end={value} duration={0.8} />
        </p>
        <div >
          <span  />
          <span>{helper}</span>
        </div>
      </div>

      <div className="admin-reference-category-stat-icon">
        <Icon aria-hidden="true" />
      </div>
    </div>
  </div>
);

const FormPage = ({
  title,
  description,
  formTitle,
  formDescription,
  formData,
  onChange,
  onSubmit,
  onBack,
  submitLabel,
  submitIcon,
  submitting,
  disabled = false,
  helperMessage = "",
  showHeading = true,
  showActions = true,
  metadata = null,
}) => (
  <section className="admin-reference-category-form-page">
    {showHeading ? (
      <div className="admin-reference-category-form-heading">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
      </div>
    ) : null}

    <div className="admin-reference-category-form-layout">
      <div className="admin-reference-category-form-card">
        <div className="admin-reference-category-form-card-heading">
          <h3>{formTitle}</h3>
          <p>{formDescription}</p>
        </div>

        <FormFields
          formData={formData}
          onChange={onChange}
          disabled={disabled}
        />

        {helperMessage ? (
          <div className="admin-reference-category-form-helper">
            {helperMessage}
          </div>
        ) : null}

        {showActions ? (
          <div className="admin-reference-category-form-actions">
            <button
              type="button"
              onClick={onSubmit}
              disabled={submitting || disabled}
              className="admin-action-button is-primary"
            >
              {submitting ? <FaSpinner aria-hidden="true" /> : submitIcon}
              {submitLabel}
            </button>
            <button
              type="button"
              onClick={onBack}
              className="admin-action-button"
            >
              Cancel
            </button>
          </div>
        ) : null}
      </div>

      {metadata ? (
        <aside className="admin-reference-category-metadata">
          <div className="admin-reference-category-form-card-heading">
            <h3>Category metadata</h3>
            <p>Current category details.</p>
          </div>
          <dl>
            <div>
              <dt>Category ID</dt>
              <dd>{metadata.id || "Not available"}</dd>
            </div>
            <div>
              <dt>Product type</dt>
              <dd>{metadata.type || "Not specified"}</dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>{metadata.createdAt || "Not available"}</dd>
            </div>
          </dl>
        </aside>
      ) : null}
    </div>
  </section>
);

const CategoryManagement = ({ mode = "list" }) => {
  const navigate = useNavigate();
  const { categoryId } = useParams();

  const isListMode = mode === "list";
  const isCreateMode = mode === "create";
  const isEditMode = mode === "edit";

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [hydratedEditId, setHydratedEditId] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [toasts, setToasts] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [savingCreate, setSavingCreate] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const fetchingCategoriesRef = useRef(false);
  const hasLoadedCategoriesRef = useRef(false);

  const showToast = useCallback((title, message, type = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, title, message, type }]);

    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 4500);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const resetCreateForm = useCallback(() => {
    setCreateForm(EMPTY_FORM);
  }, []);

  const backToCategories = useCallback(() => {
    navigate("/specifications/categories");
  }, [navigate]);

  const clearFilters = useCallback(() => {
    setSearchTerm("");
    setTypeFilter("all");
    setSortBy("newest");
  }, []);

  const fetchCategories = useCallback(
    async ({ showSuccessToast = false } = {}) => {
      if (fetchingCategoriesRef.current) return;
      fetchingCategoriesRef.current = true;

      if (hasLoadedCategoriesRef.current) setRefreshing(true);
      else setLoading(true);

      setError("");

      try {
        const token = Cookies.get("authToken");
        const res = await fetch(buildUrl("/api/categories"), {
          method: "GET",
          headers: {
            Authorization: token ? `Bearer ${token}` : "",
            "Content-Type": "application/json",
          },
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();

        let rows = [];
        if (Array.isArray(data)) rows = data;
        else if (data && Array.isArray(data.categories)) rows = data.categories;
        else if (data && Array.isArray(data.data)) rows = data.data;
        else rows = Array.isArray(data?.rows) ? data.rows : [];

        setCategories(rows.map((row) => normalizeCategory(row)));
        hasLoadedCategoriesRef.current = true;

        if (showSuccessToast) {
          showToast("Success", "Categories refreshed successfully", "success");
        }
      } catch (err) {
        console.error("Failed to fetch categories:", err);
        setError(err.message || "Failed to load categories");
        showToast("Error", "Failed to load categories", "error");
      } finally {
        setLoading(false);
        setRefreshing(false);
        fetchingCategoriesRef.current = false;
      }
    },
    [showToast],
  );

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, sortBy, typeFilter, itemsPerPage]);

  const selectedCategory = useMemo(
    () =>
      categories.find((category) => getCategoryId(category) === String(categoryId || "")) ||
      null,
    [categories, categoryId],
  );

  useEffect(() => {
    if (!isEditMode) {
      setHydratedEditId("");
      setEditForm(EMPTY_FORM);
      return;
    }

    if (!selectedCategory || !categoryId) return;
    if (hydratedEditId === categoryId) return;

    setEditForm({
      name: selectedCategory.name,
      type: selectedCategory.type,
      description: selectedCategory.description,
    });
    setHydratedEditId(categoryId);
  }, [categoryId, hydratedEditId, isEditMode, selectedCategory]);

  const handleCreateInputChange = useCallback((event) => {
    const { name, value } = event.target;
    setCreateForm((prev) => ({ ...prev, [name]: value }));
  }, []);

  const handleEditInputChange = useCallback((event) => {
    const { name, value } = event.target;
    setEditForm((prev) => ({ ...prev, [name]: value }));
  }, []);

  const filteredAndSortedCategories = useMemo(() => {
    const normalizedQuery = searchTerm.trim().toLowerCase();

    return categories
      .filter((category) => {
        if (typeFilter === "all") return true;
        return category.type === typeFilter;
      })
      .filter((category) => {
        if (!normalizedQuery) return true;
        return [category.name, category.description, category.type]
          .join(" ")
          .toLowerCase()
          .includes(normalizedQuery);
      })
      .sort((left, right) => {
        if (sortBy === "name") return left.name.localeCompare(right.name);
        if (sortBy === "type") return left.type.localeCompare(right.type);

        const leftTime = new Date(left.created_at || 0).getTime();
        const rightTime = new Date(right.created_at || 0).getTime();

        if (sortBy === "oldest") return leftTime - rightTime;
        return rightTime - leftTime;
      });
  }, [categories, searchTerm, sortBy, typeFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAndSortedCategories.length / itemsPerPage),
  );

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedCategories = filteredAndSortedCategories.slice(
    startIndex,
    startIndex + itemsPerPage,
  );

  const stats = useMemo(
    () => [
      {
        key: "total",
        label: "Total Categories",
        count: categories.length,
        subtitle: "All product types",
        Icon: FaLayerGroup,
        dotClassName: "bg-slate-500",
        statIconClassName:
          "bg-[linear-gradient(135deg,#1F5FFF_0%,#477DFF_100%)] text-white",
      },
      {
        key: "smartphone",
        label: "Smartphone Categories",
        count: categories.filter((category) => category.type === "smartphone").length,
        subtitle: "Smartphone",
        ...TYPE_META.smartphone,
      },
      {
        key: "laptop",
        label: "Laptop Categories",
        count: categories.filter((category) => category.type === "laptop").length,
        subtitle: "Laptop",
        ...TYPE_META.laptop,
      },
      {
        key: "homeappliance",
        label: "Home Appliance Categories",
        count: categories.filter((category) => category.type === "homeappliance").length,
        subtitle: "Home Appliance",
        ...TYPE_META.homeappliance,
      },
      {
        key: "network",
        label: "Network Categories",
        count: categories.filter((category) => category.type === "network").length,
        subtitle: "Network",
        ...TYPE_META.network,
      },
    ],
    [categories],
  );

  const handleCreateCategory = useCallback(async (event) => {
    event.preventDefault();

    if (!createForm.name.trim()) {
      showToast("Validation Error", "Category name is required", "error");
      return;
    }

    setSavingCreate(true);

    try {
      const token = Cookies.get("authToken");
      const res = await fetch(buildUrl("/api/categories"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: JSON.stringify(createForm),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || "Failed to add category");
      }

      const data = await res.json();
      const normalizedCategory = normalizeCategory({
        ...(data.data || data),
        created_at: data?.data?.created_at || data?.created_at || new Date().toISOString(),
      });

      setCategories((prev) => [normalizedCategory, ...prev]);
      resetCreateForm();
      showToast("Success", "Category created successfully", "success");
    } catch (err) {
      console.error("Create category error:", err);
      showToast("Error", err.message || "Failed to add category", "error");
    } finally {
      setSavingCreate(false);
    }
  }, [createForm, resetCreateForm, showToast]);

  const handleUpdateCategory = useCallback(async () => {
    if (!categoryId) {
      showToast("Selection Required", "Choose a category to edit first", "error");
      return;
    }

    if (!editForm.name.trim()) {
      showToast("Validation Error", "Category name is required", "error");
      return;
    }

    setSavingEdit(true);

    try {
      const token = Cookies.get("authToken");
      const res = await fetch(buildUrl(`/api/categories/${categoryId}`), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: JSON.stringify(editForm),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || "Failed to update category");
      }

      const data = await res.json();
      const rawSavedCategory = data.data || data;

      setCategories((prev) =>
        prev.map((category) =>
          getCategoryId(category) === String(categoryId)
            ? normalizeCategory({ ...category, ...rawSavedCategory })
            : category,
        ),
      );

      showToast("Success", "Category updated successfully", "success");
    } catch (err) {
      console.error("Update category error:", err);
      showToast("Error", err.message || "Failed to update category", "error");
    } finally {
      setSavingEdit(false);
    }
  }, [categoryId, editForm, showToast]);

  const handleDelete = useCallback(
    async (targetCategoryId, categoryName) => {
      const deleteApproval = requestDeleteApproval({
        itemName: categoryName,
        itemLabel: "category",
      });
      if (!deleteApproval) return;
      if (deleteApproval.error) {
        showToast("Delete Blocked", deleteApproval.error, "error");
        return;
      }

      setDeletingId(targetCategoryId);

      try {
        const token = Cookies.get("authToken");
        const res = await fetch(buildUrl(`/api/categories/${targetCategoryId}`), {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: token ? `Bearer ${token}` : "",
          },
          body: JSON.stringify(deleteApproval),
        });

        if (!res.ok) {
          const errorBody = await res.json().catch(() => ({}));
          throw new Error(errorBody.message || errorBody.error || "Delete failed");
        }

        setCategories((prev) =>
          prev.filter((category) => getCategoryId(category) !== targetCategoryId),
        );
        showToast("Success", "Category deleted successfully", "success");
      } catch (err) {
        console.error("Delete category error:", err);
        showToast("Error", "Failed to delete category", "error");
      } finally {
        setDeletingId("");
      }
    },
    [showToast],
  );

  const pageNumbers = buildPageNumbers(currentPage, totalPages);
  const showingFrom = filteredAndSortedCategories.length === 0 ? 0 : startIndex + 1;
  const showingTo =
    filteredAndSortedCategories.length === 0
      ? 0
      : Math.min(startIndex + itemsPerPage, filteredAndSortedCategories.length);

  const headerTitle = isCreateMode
    ? "Create category"
    : isEditMode
      ? "Edit category"
      : "Category Management";

  const headerDescription = isCreateMode
    ? "Create a catalogue category and assign it to a product type."
    : isEditMode
      ? "Update the category details and product type."
      : "Create, organize and manage product categories across all product types.";

  return (
    <main
      className={`admin-reference-screen admin-reference-category${isCreateMode ? " is-create-mode" : ""}`}
    >
        <Toasts toasts={toasts} onDismiss={removeToast} />

        <div className="admin-reference-heading">
          <div className="admin-reference-category-heading-copy">
            <div>
              <div className="admin-reference-category-title-row">
                <h1>
                  {headerTitle}
                </h1>
                <div className="admin-reference-category-title-icon">
                  <FaLayerGroup  />
                </div>
              </div>

              <p>{headerDescription}</p>
            </div>

            <div className="admin-reference-heading-actions">
              {isListMode ? (
                <>
                  <button
                    type="button"
                    onClick={() => fetchCategories({ showSuccessToast: true })}
                    disabled={refreshing || loading}
                    className="admin-action-button"
                  >
                    {refreshing || loading ? <FaSpinner aria-hidden="true" /> : <FaSyncAlt aria-hidden="true" />}
                    <span>Refresh Categories</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/specifications/categories/create")}
                    className="admin-action-button is-primary"
                  >
                    <FaPlus  />
                    <span>Add New Category</span>
                  </button>
                </>
              ) : isCreateMode ? (
                <>
                  <button
                    type="button"
                    onClick={backToCategories}
                    className="admin-action-button"
                  >
                    <FaChevronLeft aria-hidden="true" />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="submit"
                    form="category-create-form"
                    disabled={savingCreate}
                    className="admin-action-button is-primary"
                  >
                    {savingCreate ? <FaSpinner aria-hidden="true" /> : <FaPlus aria-hidden="true" />}
                    <span>{savingCreate ? "Creating..." : "Create category"}</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={backToCategories}
                    className="admin-action-button"
                  >
                    <FaChevronLeft aria-hidden="true" />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleUpdateCategory}
                    disabled={savingEdit || !selectedCategory}
                    className="admin-action-button is-primary"
                  >
                    {savingEdit ? <FaSpinner aria-hidden="true" /> : <FaSave aria-hidden="true" />}
                    <span>{savingEdit ? "Saving..." : "Save category"}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        <AdminWorkspaceTabs group="specifications" />

        {isListMode ? (
          <div className="admin-reference-category-stats">
            {stats.map((stat) => {
              return (
                <StatCard
                  key={stat.key}
                  icon={stat.Icon}
                  label={stat.label}
                  value={stat.count}
                  helper={stat.subtitle}


                />
              );
            })}
          </div>
        ) : null}

        {error ? (
          <div className="admin-reference-error" role="alert">
            <FaExclamationCircle  />
            <div>
              <p >Unable to load categories</p>
              <p >{error}</p>
            </div>
          </div>
        ) : null}

        {isCreateMode ? (
          <div className="admin-reference-category-create-layout">
            <section className="admin-reference-category-form-card">
              <div className="admin-reference-category-form-card-heading">
                <h2>Category details</h2>
                <p>Enter the category name, product type, and an optional description.</p>
              </div>
              <form
                id="category-create-form"
                onSubmit={handleCreateCategory}
                className="admin-reference-category-create-form"
              >
                <FormFields
                  formData={createForm}
                  onChange={handleCreateInputChange}
                />
              </form>
            </section>

            <aside className="admin-reference-category-availability">
              <div className="admin-reference-category-availability-heading">
                <div>
                  <h2>Category visibility</h2>
                  <p>New categories are available after they are created.</p>
                </div>
                <span>Visible on creation</span>
              </div>
              <div className="admin-reference-category-availability-row">
                <span>Product type</span>
                <strong>
                  {PRODUCT_TYPES.find((type) => type.value === createForm.type)?.label}
                </strong>
              </div>
              <div className="admin-reference-category-availability-note">
                <FaCheckCircle aria-hidden="true" />
                <p>
                  Category visibility follows the product type selected in the
                  details form.
                </p>
              </div>
            </aside>
          </div>
        ) : null}

        {isEditMode ? (
          <FormPage
            title="Edit category"
            description="Update the category details and product type."
            formTitle="Category details"
            formDescription="Enter the information for this section."
            formData={editForm}
            onChange={handleEditInputChange}
            onSubmit={handleUpdateCategory}
            onBack={backToCategories}
            submitLabel="Update Category"
            submitIcon={<FaSave  />}
            submitting={savingEdit}
            disabled={!selectedCategory && !loading}
            helperMessage={
              !loading && !selectedCategory
                ? "The selected category could not be found. Return to the registry and choose another category."
                : ""
            }
            showHeading={false}
            showActions={false}
            metadata={
              selectedCategory
                ? {
                    id: getCategoryId(selectedCategory),
                    type: getTypeMeta(selectedCategory.type).label,
                    createdAt: formatDateTime(selectedCategory.created_at),
                  }
                : null
            }
          />
        ) : null}

        {isListMode ? (
          <section className="admin-reference-category-registry">
            <div className="admin-reference-category-toolbar-panel">
              <div className="admin-reference-category-registry-heading">
                <div className="admin-reference-category-registry-title">
                  <h2 >
                    Category Registry
                  </h2>
                  <p >
                    Showing {showingFrom} to {showingTo} of{" "}
                    {filteredAndSortedCategories.length} categories
                  </p>
                </div>

                <div className="admin-reference-toolbar admin-reference-category-toolbar">
                  <label className="admin-reference-search">
                    <FaSearch  />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(event) => setSearchTerm(event.target.value)}
                      placeholder="Search categories..."
                      aria-label="Search categories"
                    />
                  </label>

                  <div className="admin-reference-filters">
                    <select
                      value={typeFilter}
                      onChange={(event) => setTypeFilter(event.target.value)}

                    >
                      <option value="all">All Types</option>
                      {PRODUCT_TYPES.map((type) => (
                        <option key={type.value} value={type.value}>
                          {type.label}
                        </option>
                      ))}
                    </select>

                    <select
                      value={sortBy}
                      onChange={(event) => setSortBy(event.target.value)}

                    >
                      <option value="newest">Sort by: Newest First</option>
                      <option value="oldest">Sort by: Oldest First</option>
                      <option value="name">Sort by: Name A-Z</option>
                      <option value="type">Sort by: Type</option>
                    </select>

                    <div className="admin-reference-filter-label">
                      <FaFilter  />
                      <span>Filters</span>
                    </div>

                    <button
                      type="button"
                      onClick={clearFilters}
                      className="admin-reference-reset"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="admin-reference-category-state">
                <div className="admin-reference-category-state-icon">
                  <FaSpinner  />
                </div>
                <p >
                  Loading category registry
                </p>
                <p >
                  Fetching categories and product-type data.
                </p>
              </div>
            ) : filteredAndSortedCategories.length === 0 ? (
              <div className="admin-reference-category-state">
                <div className="admin-reference-category-state-icon">
                  <FaLayerGroup  />
                </div>
                <p >
                  {searchTerm || typeFilter !== "all"
                    ? "No categories match the current filters"
                    : "No categories found"}
                </p>
                <p >
                  {searchTerm || typeFilter !== "all"
                    ? "Try changing the search query or type filter to see more results."
                    : "Create your first category using the dedicated create page."}
                </p>
              </div>
            ) : (
              <>
                <div className="admin-reference-table-card admin-reference-category-table">
                  <div className="admin-reference-table-scroll">
                  <CommonTable className="hooks-table-compact">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Category Name</th>
                        <th>Product Type</th>
                        <th>Description</th>
                        <th>Created At</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedCategories.map((category, index) => {
                        const typeMeta = getTypeMeta(category.type);
                        const TypeIcon = typeMeta.Icon;
                        const normalizedCategoryId = getCategoryId(category);

                        return (
                          <tr
                            key={normalizedCategoryId}

                          >
                            <td>
                              {startIndex + index + 1}
                            </td>
                            <td>
                              <div className="hooks-table-product-name">
                                {category.name}
                              </div>
                            </td>
                            <td>
                              <span className="hooks-table-badge hooks-table-badge-blue">
                                <TypeIcon  />
                                {typeMeta.label}
                              </span>
                            </td>
                            <td>
                              <div className="hooks-table-note">
                                {category.description || "No description provided"}
                              </div>
                            </td>
                            <td>
                              {formatDateTime(category.created_at)}
                            </td>
                            <td>
                              <div className="hooks-table-actions">
                                <button
                                  type="button"
                                  onClick={() =>
                                    navigate(
                                      `/specifications/categories/edit/${normalizedCategoryId}`,
                                    )
                                  }
                                  aria-label={`Edit ${category.name}`}
                                  title={`Edit ${category.name}`}
                                >
                                  <FaEdit aria-hidden="true" />
                                  <span className="sr-only">Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDelete(normalizedCategoryId, category.name)
                                  }
                                  disabled={deletingId === normalizedCategoryId}
                                  aria-label={`Delete ${category.name}`}
                                  title={`Delete ${category.name}`}
                                >
                                  {deletingId === normalizedCategoryId ? (
                                    <FaSpinner aria-hidden="true" />
                                  ) : (
                                    <FaTrash aria-hidden="true" />
                                  )}
                                  <span className="sr-only">Delete</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </CommonTable>
                  </div>
                </div>

                <div className="admin-reference-mobile-cards admin-reference-category-cards">
                  {paginatedCategories.map((category, index) => {
                    const typeMeta = getTypeMeta(category.type);
                    const TypeIcon = typeMeta.Icon;
                    const normalizedCategoryId = getCategoryId(category);

                    return (
                      <article
                        className="admin-reference-category-card"
                        key={normalizedCategoryId}

                      >
                        <div >
                          <div >
                            <div>
                              <p >
                                Category #{startIndex + index + 1}
                              </p>
                              <h3 >
                                {category.name}
                              </h3>
                            </div>
                            <span

                            >
                              <TypeIcon  />
                              {typeMeta.label}
                            </span>
                          </div>

                          <div >
                            <div >
                              <span >Description</span>
                              <span >
                                {category.description || "No description provided"}
                              </span>
                            </div>
                            <div >
                              <span >Created At</span>
                              <span >
                                {formatDateTime(category.created_at)}
                              </span>
                            </div>
                          </div>

                          <div >
                            <button
                              type="button"
                              onClick={() =>
                                navigate(
                                  `/specifications/categories/edit/${normalizedCategoryId}`,
                                )
                              }

                            >
                              <FaEdit  />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleDelete(normalizedCategoryId, category.name)
                              }
                              disabled={deletingId === normalizedCategoryId}

                            >
                              {deletingId === normalizedCategoryId ? (
                                <FaSpinner  />
                              ) : (
                                <FaTrash  />
                              )}
                              Delete
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}

            {filteredAndSortedCategories.length > 0 ? (
              <div className="admin-reference-pagination admin-reference-category-pagination">
                <div className="admin-reference-category-page-size">
                  <div>
                    <span>Rows per page:</span>
                    <select
                      value={itemsPerPage}
                      onChange={(event) =>
                        setItemsPerPage(Number(event.target.value))
                      }

                    >
                      {ITEMS_PER_PAGE_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="admin-reference-pagination-controls">
                    <button
                      type="button"
                      onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                      disabled={currentPage === 1}

                    >
                      <FaChevronLeft  />
                    </button>

                    {pageNumbers.map((pageNumber) => (
                      <button
                        key={pageNumber}
                        type="button"
                        onClick={() => setCurrentPage(pageNumber)}

                      >
                        {pageNumber}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() =>
                        setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                      }
                      disabled={currentPage === totalPages}

                    >
                      <FaChevronRight  />
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}
    </main>
  );
};

export default CategoryManagement;
