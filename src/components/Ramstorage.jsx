import CommonTable from "./Ui/CommonTable";
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaCheckCircle,
  FaChevronLeft,
  FaChevronRight,
  FaDownload,
  FaEdit,
  FaExclamationCircle,
  FaHdd,
  FaMemory,
  FaPlus,
  FaSearch,
  FaSpinner,
  FaTimes,
  FaTrash,
} from "react-icons/fa";
import Cookies from "js-cookie";
import { buildUrl } from "../api";
import { requestDeleteApproval } from "../utils/deleteApproval";
import {
  EditorStatusChip,
} from "./MobileEditorUi";
import AdminWorkspaceTabs from "./Ui/AdminWorkspaceTabs";

const PRODUCT_TYPE_OPTIONS = [
  { value: "all", label: "All Types" },
  { value: "smartphone", label: "Smartphone" },
  { value: "tablet", label: "Tablet" },
  { value: "desktop/laptop", label: "Desktop / Laptop" },
];

const UNIT_OPTIONS = ["GB", "TB"];

const createEditorState = (optionType = "ram", overrides = {}) => ({
  optionType,
  capacity: "",
  unit: "GB",
  slug: "",
  displayName: "",
  status: "active",
  sortOrder: "0",
  assignMode: "all",
  metaTitle: "",
  metaDescription: "",
  ...overrides,
});

const slugifyValue = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const buildOptionValue = (capacity, unit) => {
  const normalizedCapacity = String(capacity || "").trim();
  if (!normalizedCapacity) return "";
  return `${normalizedCapacity} ${String(unit || "").trim().toUpperCase()}`.trim();
};

const parseOptionValue = (value) => {
  const text = String(value || "").trim();
  const match = text.match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]+)?$/);
  if (!match) {
    return {
      capacity: text.replace(/[a-zA-Z]+$/g, "").trim(),
      unit: text.toLowerCase().includes("tb") ? "TB" : "GB",
    };
  }

  return {
    capacity: match[1] || "",
    unit: (match[2] || "GB").toUpperCase(),
  };
};

const parseMemoryRank = (value) => {
  const text = String(value || "").trim().toLowerCase();
  const match = text.match(/(\d+(?:\.\d+)?)/);
  if (!match) return Number.MAX_SAFE_INTEGER;

  const amount = Number(match[1]);
  if (!Number.isFinite(amount)) return Number.MAX_SAFE_INTEGER;

  if (text.includes("tb")) return amount * 1024;
  if (text.includes("gb")) return amount;
  if (text.includes("mb")) return amount / 1024;
  if (text.includes("kb")) return amount / 1048576;
  return amount;
};

const formatProductTypeLabel = (value) => {
  if (!value) return "All Products";
  if (value === "desktop/laptop") return "Desktop / Laptop";
  return value.charAt(0).toUpperCase() + value.slice(1);
};

const buildOptionSummary = (rows, key) => {
  const otherKey = key === "ram" ? "storage" : "ram";
  const map = new Map();

  rows.forEach((row) => {
    const value = String(row[key] || "").trim();
    if (!value) return;

    const existing = map.get(value) || {
      key: value,
      label: value,
      displayLabel:
        row.display_name ||
        row.displayName ||
        (key === "ram" ? `${value} RAM` : value),
      slug: row.slug || slugifyValue(value),
      type: key === "ram" ? "RAM" : "Storage",
      products: 0,
      hasProducts: false,
      productTypes: new Set(),
      pairings: new Set(),
      statuses: new Set(),
      sortOrders: [],
      items: [],
    };

    const productCount =
      row.products_using ??
      row.productsUsing ??
      row.product_count ??
      row.productCount;
    if (productCount !== undefined && productCount !== null) {
      const count = Number(productCount);
      if (Number.isFinite(count)) {
        existing.products += count;
        existing.hasProducts = true;
      }
    }
    existing.items.push(row);
    if (row.product_type) {
      existing.productTypes.add(formatProductTypeLabel(row.product_type));
    }

    const pairingValue = String(row[otherKey] || "").trim();
    if (pairingValue) {
      existing.pairings.add(pairingValue);
    }

    existing.statuses.add(
      String(row.status || "active").toLowerCase() === "inactive"
        ? "inactive"
        : "active",
    );

    const numericSort =
      Number(row.sort_order ?? row.sortOrder ?? row.order ?? row.sequence) || 0;
    if (numericSort > 0) {
      existing.sortOrders.push(numericSort);
    }

    map.set(value, existing);
  });

  return Array.from(map.values())
    .sort(
      (a, b) =>
        parseMemoryRank(a.label) - parseMemoryRank(b.label) ||
        a.label.localeCompare(b.label),
    )
    .map((item, index) => ({
      ...item,
      products: item.hasProducts ? item.products : null,
      status: item.statuses.has("active") ? "Active" : "Inactive",
      sortOrder:
        item.sortOrders.length > 0
          ? Math.min(...item.sortOrders)
          : index + 1,
      productTypes: Array.from(item.productTypes),
      pairings: Array.from(item.pairings),
    }));
};

const formatWorkspaceDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
};

const RamStorageConfig = () => {
  const navigate = useNavigate();
  const [configs, setConfigs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingOption, setEditingOption] = useState(null);
  const [activeTab, setActiveTab] = useState("ram");
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState("memory-storage");
  const [searchTerm, setSearchTerm] = useState("");
  const [parentCategoryFilter, setParentCategoryFilter] = useState("all");
  const [categoryStatusFilter, setCategoryStatusFilter] = useState("all");
  const [categoryPage, setCategoryPage] = useState(1);
  const [productTypeFilter, setProductTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("active");
  const [currentPage, setCurrentPage] = useState(1);
  const [toasts, setToasts] = useState([]);
  const [editorState, setEditorState] = useState(createEditorState("ram"));

  const showToast = (title, message, type = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, title, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 4500);
  };

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  };

  const fetchConfigs = async (silent = false) => {
    setLoading(true);
    setError("");

    try {
      const token = Cookies.get("authToken");
      const response = await fetch(buildUrl("/api/ram-storage-config"), {
        method: "GET",
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      let rows = [];

      if (Array.isArray(data)) rows = data;
      else if (data && Array.isArray(data.configs)) rows = data.configs;
      else if (data && Array.isArray(data.data)) rows = data.data;
      else if (data && Array.isArray(data.rows)) rows = data.rows;
      else rows = data?.ram_storage_long || [];

      setConfigs(rows);
      if (!silent) {
        showToast("Refreshed", "RAM / Storage options updated.", "success");
      }
    } catch (err) {
      console.error("Failed to fetch configurations:", err);
      setError(err.message || "Failed to load configurations");
      showToast("Error", "Failed to load RAM / Storage options.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConfigs(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const fetchCategories = async () => {
      setCategoriesLoading(true);
      try {
        const token = Cookies.get("authToken");
        const response = await fetch(buildUrl("/api/categories"), {
          method: "GET",
          headers: {
            Authorization: token ? `Bearer ${token}` : "",
            "Content-Type": "application/json",
          },
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        const rows = Array.isArray(data)
          ? data
          : Array.isArray(data?.categories)
            ? data.categories
            : Array.isArray(data?.data)
              ? data.data
              : Array.isArray(data?.rows)
                ? data.rows
                : [];
        if (!cancelled) setCategories(rows);
      } catch (error) {
        console.error("Failed to fetch categories for memory configuration:", error);
        if (!cancelled) setCategories([]);
      } finally {
        if (!cancelled) setCategoriesLoading(false);
      }
    };
    fetchCategories();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchTerm, productTypeFilter, statusFilter]);

  const normalizedConfigs = useMemo(
    () =>
      configs.map((config) => ({
        ...config,
        ram: String(config.ram || "").trim(),
        storage: String(config.storage || "").trim(),
        product_type: config.product_type || config.long || "",
      })),
    [configs],
  );

  const categoryConfigurationRows = useMemo(() => {
    const categoryRows = categories.map((category) => ({
        key: `category-${category.id || category._id || category.category_id || category.name}`,
        id: category.id || category._id || category.category_id || category.categoryId || category.slug,
      name: category.name || "Untitled Category",
      type: "Product category",
      parent: "—",
      configuration: "—",
      updatedAt: category.updated_at || category.created_at || category.updatedAt || category.createdAt,
      status: String(category.status || "active").toLowerCase(),
      kind: "category",
      categoryType: category.product_type || category.type || "",
    }));
    const configRows = normalizedConfigs.map((config) => {
      const typeKey = String(config.product_type || "").trim().toLowerCase();
      const parentCategory = categories.find((category) =>
        String(category.product_type || category.type || "").trim().toLowerCase() === typeKey,
      );
      const parent = parentCategory?.name || formatProductTypeLabel(config.product_type);
      return {
        key: `memory-${config.id}`,
        id: config.id,
        name: `${config.ram || "—"} RAM + ${config.storage || "—"}`,
        type: "Memory config",
        parent,
        configuration: `${config.ram || "—"} / ${config.storage || "—"}`,
        updatedAt: config.updated_at || config.created_at || config.updatedAt || config.createdAt,
        status: String(config.status || "active").toLowerCase(),
        kind: "memory",
        ram: config.ram,
        storage: config.storage,
        productType: config.product_type,
        config,
      };
    });
    return [...categoryRows, ...configRows];
  }, [categories, normalizedConfigs]);

  const filteredCategoryConfigurationRows = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return categoryConfigurationRows.filter((row) => {
      const matchesQuery = !query ||
        [row.name, row.type, row.parent, row.configuration, row.categoryType, row.productType]
          .some((value) => String(value || "").toLowerCase().includes(query));
      const matchesParent = parentCategoryFilter === "all" || row.parent === parentCategoryFilter || row.name === parentCategoryFilter;
      const matchesStatus = categoryStatusFilter === "all" || row.status === categoryStatusFilter;
      return matchesQuery && matchesParent && matchesStatus;
    });
  }, [categoryConfigurationRows, searchTerm, parentCategoryFilter, categoryStatusFilter]);

  const categoryRowsPerPage = 5;
  const categoryTotalPages = Math.max(1, Math.ceil(filteredCategoryConfigurationRows.length / categoryRowsPerPage));
  const categoryStartIndex = (categoryPage - 1) * categoryRowsPerPage;
  const paginatedCategoryConfigurationRows = filteredCategoryConfigurationRows.slice(categoryStartIndex, categoryStartIndex + categoryRowsPerPage);

  useEffect(() => {
    setCategoryPage(1);
  }, [searchTerm, parentCategoryFilter, categoryStatusFilter]);

  const ramOptions = useMemo(
    () => buildOptionSummary(normalizedConfigs, "ram"),
    [normalizedConfigs],
  );
  const storageOptions = useMemo(
    () => buildOptionSummary(normalizedConfigs, "storage"),
    [normalizedConfigs],
  );
  const combinedOptions = useMemo(
    () =>
      normalizedConfigs.map((config, index) => ({
        key: `combined-${config.id || index}`,
        label: `${config.ram || "—"} RAM + ${config.storage || "—"}`,
        displayLabel:
          config.display_name ||
          config.displayName ||
          `${config.ram || "—"} RAM / ${config.storage || "—"}`,
        slug:
          config.slug ||
          slugifyValue(`${config.ram || ""}-${config.storage || ""}`),
        type: "Combined",
        products:
          config.products_using ?? config.productsUsing ?? config.product_count ?? null,
        productTypes: config.product_type
          ? [formatProductTypeLabel(config.product_type)]
          : [],
        pairings: [],
        status:
          String(config.status || "active").toLowerCase() === "inactive"
            ? "Inactive"
            : "Active",
        sortOrder:
          Number(config.sort_order ?? config.sortOrder ?? config.order) ||
          index + 1,
        items: [config],
        config,
      })),
    [normalizedConfigs],
  );

  const activeTabLabel =
    activeTab === "ram"
      ? "RAM"
      : activeTab === "storage"
        ? "Storage"
        : "Combined";
  const optionRows =
    activeTab === "ram"
      ? ramOptions
      : activeTab === "storage"
        ? storageOptions
        : combinedOptions;
  const creationTargets = useMemo(() => {
    const counterpartKey = editorState.optionType === "ram" ? "storage" : "ram";
    const targets = new Map();

    normalizedConfigs.forEach((item) => {
      const counterpartValue = String(item[counterpartKey] || "").trim();
      if (!counterpartValue) return;

      const productType = String(item.product_type || "").trim();
      const targetKey = `${counterpartValue}::${productType || "all"}`;
      if (!targets.has(targetKey)) {
        targets.set(targetKey, { counterpartValue, productType });
      }
    });

    return Array.from(targets.values()).sort((a, b) => {
      const rankDifference =
        parseMemoryRank(a.counterpartValue) - parseMemoryRank(b.counterpartValue);
      if (rankDifference !== 0) return rankDifference;
      return a.counterpartValue.localeCompare(b.counterpartValue);
    });
  }, [editorState.optionType, normalizedConfigs]);

  const filteredOptions = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return optionRows.filter((option) => {
      const queryMatch =
        !query ||
        option.label.toLowerCase().includes(query) ||
        option.displayLabel.toLowerCase().includes(query) ||
        option.slug.toLowerCase().includes(query) ||
        option.pairings.some((item) => item.toLowerCase().includes(query)) ||
        option.productTypes.some((item) => item.toLowerCase().includes(query));

      const typeMatch =
        productTypeFilter === "all" ||
        option.items.some((item) => item.product_type === productTypeFilter);
      const statusMatch =
        statusFilter === "all" ||
        option.status.toLowerCase() === statusFilter;

      return queryMatch && typeMatch && statusMatch;
    });
  }, [optionRows, productTypeFilter, searchTerm, statusFilter]);

  const itemsPerPage = 5;
  const totalPages = Math.max(
    1,
    Math.ceil(filteredOptions.length / itemsPerPage),
  );
  const currentPageSafe = Math.min(currentPage, totalPages);
  const startIndex = (currentPageSafe - 1) * itemsPerPage;
  const paginatedOptions = filteredOptions.slice(
    startIndex,
    startIndex + itemsPerPage,
  );

  const previewValue =
    editorState.displayName.trim() ||
    buildOptionValue(editorState.capacity, editorState.unit) ||
    `${editorState.optionType === "ram" ? "RAM" : "Storage"} Option`;
  const previewSuggestedSlug = slugifyValue(previewValue);
  const previewSlug = editorState.slug.trim() || previewSuggestedSlug;
  const previewStatusTone =
    editorState.status === "inactive" ? "danger" : "success";
  const previewTypeLabel = editorState.optionType === "ram" ? "RAM" : "Storage";
  const editorHeading = editingOption
    ? "Edit RAM / Storage Option"
    : "Add RAM / Storage Option";
  const editorDescription = editingOption
    ? "Update the selected RAM or Storage option."
    : "Create a new RAM or Storage option.";

  const resetForm = (optionType = activeTab) => {
    setEditingOption(null);
    setEditorState(
      createEditorState(optionType, {
        sortOrder: String(
          (optionType === "ram" ? ramOptions.length : storageOptions.length) + 1,
        ),
      }),
    );
  };

  const closeForm = () => {
    resetForm(activeTab);
    setShowForm(false);
  };

  const handleEditorChange = (field, value) => {
    setEditorState((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleAddNew = (tab = activeTab) => {
    setActiveTab(tab);
    resetForm(tab);
    setShowForm(true);
  };

  const handleEditOption = (option) => {
    const optionType =
      option.type === "RAM" || option.type === "Combined" ? "ram" : "storage";
    const parsed = parseOptionValue(option.label);
    const sourceItem =
      option.items.find(
        (item) =>
          String(item.status || "active").toLowerCase() ===
          (option.status === "Inactive" ? "inactive" : "active"),
      ) || option.items[0] || {};

    setActiveTab(optionType);
    setEditingOption(option);
    setEditorState(
      createEditorState(optionType, {
        capacity: parsed.capacity,
        unit: parsed.unit || "GB",
        slug: sourceItem.slug || option.slug || slugifyValue(option.label),
        displayName: option.label,
        status: option.status === "Inactive" ? "inactive" : "active",
        sortOrder: String(
          sourceItem.sort_order ??
            sourceItem.sortOrder ??
            sourceItem.order ??
            option.sortOrder ??
            0,
        ),
        assignMode:
          sourceItem.assign_mode === "specific" ? "specific" : "all",
        metaTitle: String(
          sourceItem.meta_title || sourceItem.metaTitle || "",
        ),
        metaDescription: String(
          sourceItem.meta_description || sourceItem.metaDescription || "",
        ),
      }),
    );
    setShowForm(true);
  };

  const updateOptionRequest = async (item, token) => {
    const payload = {
      ram:
        editorState.optionType === "ram"
          ? previewValue
          : String(item.ram || "").trim(),
      storage:
        editorState.optionType === "storage"
          ? previewValue
          : String(item.storage || "").trim(),
      product_type: item.product_type || "",
      long: item.product_type || "",
      status: editorState.status,
      slug: previewSlug,
      display_name: previewValue,
      sort_order: Number(editorState.sortOrder) || 0,
      assign_mode: editorState.assignMode,
      meta_title: editorState.metaTitle.trim(),
      meta_description: editorState.metaDescription.trim(),
    };

    const response = await fetch(buildUrl(`/api/ram-storage-config/${item.id}`), {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: token ? `Bearer ${token}` : "",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error("Save failed");
    }
  };

  const createOptionRequest = async (target, token) => {
    const payload = {
      ram:
        editorState.optionType === "ram"
          ? previewValue
          : target.counterpartValue,
      storage:
        editorState.optionType === "storage"
          ? previewValue
          : target.counterpartValue,
      product_type: target.productType || "",
      long: target.productType || "",
      status: editorState.status,
      slug: previewSlug,
      display_name: previewValue,
      sort_order: Number(editorState.sortOrder) || 0,
      assign_mode: editorState.assignMode,
      meta_title: editorState.metaTitle.trim(),
      meta_description: editorState.metaDescription.trim(),
    };

    const response = await fetch(buildUrl("/api/ram-storage-config"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: token ? `Bearer ${token}` : "",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error("Save failed");
    }
  };

  const handleSave = async () => {
    const normalizedValue = buildOptionValue(
      editorState.capacity,
      editorState.unit,
    );
    const finalLabel = editorState.displayName.trim() || normalizedValue;

    if (!editorState.capacity.trim()) {
      showToast("Validation", "Capacity is required.", "error");
      return;
    }

    if (!editorState.unit.trim()) {
      showToast("Validation", "Unit is required.", "error");
      return;
    }

    if (!finalLabel.trim()) {
      showToast("Validation", "Display name is required.", "error");
      return;
    }

    setSaving(true);
    try {
      const token = Cookies.get("authToken");

      if (editingOption) {
        for (const item of editingOption.items) {
          await updateOptionRequest(item, token);
        }
      } else {
        if (!creationTargets.length) {
          showToast(
            "Validation",
            editorState.optionType === "ram"
              ? "Add at least one storage option before creating a RAM option."
              : "Add at least one RAM option before creating a storage option.",
            "error",
          );
          return;
        }

        for (const target of creationTargets) {
          await createOptionRequest(target, token);
        }
      }

      await fetchConfigs(true);
      showToast(
        "Saved",
        editingOption
          ? "Option updated successfully."
          : "Option created successfully.",
        "success",
      );
      closeForm();
    } catch (err) {
      console.error("Save error:", err);
      showToast("Error", "Failed to save option.", "error");
    } finally {
      setSaving(false);
    }
  };

  const deleteConfigRequest = async (id, token, deleteApproval) => {
    const response = await fetch(buildUrl(`/api/ram-storage-config/${id}`), {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: token ? `Bearer ${token}` : "",
      },
      body: JSON.stringify(deleteApproval),
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(errorBody.message || errorBody.error || "Delete failed");
    }
  };

  const handleDeleteOption = async (option) => {
    const ids = option.items
      .map((item) => item.id)
      .filter((id) => id !== undefined && id !== null);

    if (!ids.length) {
      showToast("Error", "No linked configurations were found.", "error");
      return;
    }

    const deleteApproval = requestDeleteApproval({
      itemName:
        ids.length > 1
          ? `${option.label} (${ids.length} configurations)`
          : option.label,
      itemLabel: "RAM/storage configuration",
    });
    if (!deleteApproval) return;
    if (deleteApproval.error) {
      showToast("Delete Blocked", deleteApproval.error, "error");
      return;
    }

    setSaving(true);
    try {
      const token = Cookies.get("authToken");
      for (const id of ids) {
        await deleteConfigRequest(id, token, deleteApproval);
      }

      await fetchConfigs(true);
      showToast(
        "Deleted",
        ids.length > 1
          ? `${option.label} and its linked configurations were removed.`
          : "Configuration deleted successfully.",
        "success",
      );
    } catch (err) {
      console.error("Delete error:", err);
      showToast("Error", "Failed to delete configuration.", "error");
    } finally {
      setSaving(false);
    }
  };

  const switchWorkspaceTab = (tab) => {
    setActiveWorkspaceTab(tab);
    setSearchTerm("");
    setParentCategoryFilter("all");
    setCategoryStatusFilter("all");
    setProductTypeFilter("all");
    setCurrentPage(1);
    setCategoryPage(1);
  };

  const exportCategoryConfigurations = () => {
    const quote = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const rows = [
      ["Name", "Type", "Parent", "Configuration", "Updated", "Status"],
      ...filteredCategoryConfigurationRows.map((row) => [
        row.name,
        row.type,
        row.parent,
        row.configuration,
        formatWorkspaceDate(row.updatedAt),
        row.status,
      ]),
    ];
    const blob = new Blob([rows.map((row) => row.map(quote).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "MobilesX_Categories_and_Configurations.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(url);
  };

  const exportOptions = () => {
    const quote = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const rows = [
      ["Configuration", "Type", "Display label", "Sort order", "Products using", "Status"],
      ...filteredOptions.map((option) => [
        option.label,
        option.type,
        option.displayLabel,
        option.sortOrder,
        option.products,
        option.status,
      ]),
    ];
    const blob = new Blob(
      [rows.map((row) => row.map(quote).join(",")).join("\r\n")],
      { type: "text/csv;charset=utf-8" },
    );
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `MobilesX_${activeTabLabel}_Configurations.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(url);
  };

  if (showForm) {
    return (
      <div >
        <div >
          {toasts.map((toast) => (
            <div
              key={toast.id}

            >
              {toast.type === "success" ? (
                <FaCheckCircle  />
              ) : (
                <FaExclamationCircle  />
              )}
              <div >
                <p >
                  {toast.title}
                </p>
                <p >{toast.message}</p>
              </div>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}

              >
                <FaTimes  />
              </button>
            </div>
          ))}
        </div>

        <div >
          <div >
            <div>
              <div >
                <span>Dashboard</span>
                <span>&gt;</span>
                <span>Master Data</span>
                <span>&gt;</span>
                <span>RAM / Storage</span>
                <span>&gt;</span>
                <span >
                  {editingOption ? "Edit Option" : "Add New Option"}
                </span>
              </div>
              <h1 >
                {editorHeading}
              </h1>
              <p >{editorDescription}</p>
            </div>

            <button
              type="button"
              onClick={closeForm}

            >
              <FaChevronLeft  />
              <span>Back to RAM / Storage</span>
            </button>
          </div>
        </div>

        <section >
          <div >
            <h2 >
              Option Preview
            </h2>
          </div>
          <div >
            <div >
              <div >
                {editorState.optionType === "ram" ? (
                  <FaMemory  />
                ) : (
                  <FaHdd  />
                )}
              </div>
              <div >
                <p >
                  {previewValue}
                </p>
                <div >
                  <span >
                    {previewTypeLabel}
                  </span>
                  <EditorStatusChip
                    label={
                      editorState.status === "inactive" ? "Inactive" : "Active"
                    }
                    tone={previewStatusTone}

                  />
                </div>
              </div>
            </div>
            <div >
              <div >
                <span>Slug</span>
                <span >
                  {previewSlug || "Will be generated"}
                </span>
              </div>
              <div >
                <span>Sort Order</span>
                <span >
                  {editorState.sortOrder || "0"}
                </span>
              </div>
            </div>
          </div>
        </section>

        <div >
          <div >
            <section >
              <div >
                <h2 >
                  Option Information
                </h2>
              </div>
              <div >
                <div >
                  <div>
                    <label >
                      Option Type <span >*</span>
                    </label>
                    <div >
                      {[
                        { id: "ram", label: "RAM", icon: FaMemory },
                        { id: "storage", label: "Storage", icon: FaHdd },
                      ].map((option) => {
                        const Icon = option.icon;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            disabled={Boolean(editingOption)}
                            onClick={() => {
                              handleEditorChange("optionType", option.id);
                              setActiveTab(option.id);
                            }}

                          >
                            <Icon  />
                            <span>{option.label}</span>
                          </button>
                        );
                      })}
                    </div>
                    {editingOption ? (
                      <p >
                        Option type stays fixed while editing an existing value.
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label >
                      Capacity <span >*</span>
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={editorState.capacity}
                      onChange={(event) =>
                        handleEditorChange("capacity", event.target.value)
                      }
                      placeholder="Enter capacity value"

                    />
                    <p >
                      Enter numeric value only. Example: 8
                    </p>
                  </div>

                  <div>
                    <label >
                      Unit <span >*</span>
                    </label>
                    <select
                      value={editorState.unit}
                      onChange={(event) =>
                        handleEditorChange("unit", event.target.value)
                      }

                    >
                      {UNIT_OPTIONS.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                    </select>
                    <p >
                      Select GB or TB unit.
                    </p>
                  </div>
                </div>

                <div >
                  <div>
                    <label >
                      Slug <span >*</span>
                    </label>
                    <input
                      type="text"
                      value={editorState.slug}
                      onChange={(event) =>
                        handleEditorChange("slug", event.target.value)
                      }
                      placeholder="Enter slug"

                    />
                    <div >
                      <span>URL-friendly unique identifier. Example: 8gb</span>
                      {previewSuggestedSlug ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleEditorChange("slug", previewSuggestedSlug)
                          }

                        >
                          Use suggested: {previewSuggestedSlug}
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div>
                    <label >
                      Display Name <span >*</span>
                    </label>
                    <input
                      type="text"
                      value={editorState.displayName}
                      onChange={(event) =>
                        handleEditorChange("displayName", event.target.value)
                      }
                      placeholder="Enter display name"

                    />
                    <p >
                      This name will be shown on the website. Example: 8 GB
                    </p>
                  </div>
                </div>

                <div>
                  <label >
                    Status
                  </label>
                  <div >
                    {[
                      {
                        id: "active",
                        title: "Active",
                        description: "Option will be visible and available.",
                      },
                      {
                        id: "inactive",
                        title: "Inactive",
                        description: "Option will be hidden and unavailable.",
                      },
                    ].map((status) => {
                      return (
                        <button
                          key={status.id}
                          type="button"
                          onClick={() =>
                            handleEditorChange("status", status.id)
                          }

                        >
                          <span

                          >
                            •
                          </span>
                          <span>
                            <span >
                              {status.title}
                            </span>
                            <span >
                              {status.description}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            <section >
              <div >
                <h2 >
                  Option Settings
                </h2>
              </div>
              <div >
                <div>
                  <label >
                    Sort Order
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editorState.sortOrder}
                    onChange={(event) =>
                      handleEditorChange("sortOrder", event.target.value)
                    }

                  />
                  <p >
                    Lower numbers appear first in listings.
                  </p>
                </div>

                <div>
                  <label >
                    Assign to Products
                  </label>
                  <div >
                    {[
                      {
                        id: "all",
                        title: "All Existing & Future Products",
                        description:
                          "This option will be available for all products.",
                      },
                      {
                        id: "specific",
                        title: "Select Specific Products",
                        description:
                          "You can select products after saving this option.",
                      },
                    ].map((assignment) => {
                      return (
                        <button
                          key={assignment.id}
                          type="button"
                          onClick={() =>
                            handleEditorChange("assignMode", assignment.id)
                          }

                        >
                          <span

                          >
                            •
                          </span>
                          <span>
                            <span >
                              {assignment.title}
                            </span>
                            <span >
                              {assignment.description}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            <section >
              <div >
                <h2 >
                  SEO Information{" "}
                  <span >(Optional)</span>
                </h2>
              </div>
              <div >
                <div >
                  <div>
                    <div >
                      <label >
                        Meta Title
                      </label>
                      <span >
                        {editorState.metaTitle.length} / 60
                      </span>
                    </div>
                    <input
                      type="text"
                      value={editorState.metaTitle}
                      onChange={(event) =>
                        handleEditorChange(
                          "metaTitle",
                          event.target.value.slice(0, 60),
                        )
                      }
                      placeholder="Enter meta title"

                    />
                  </div>

                  <div>
                    <div >
                      <label >
                        Meta Description
                      </label>
                      <span >
                        {editorState.metaDescription.length} / 160
                      </span>
                    </div>
                    <textarea
                      value={editorState.metaDescription}
                      onChange={(event) =>
                        handleEditorChange(
                          "metaDescription",
                          event.target.value.slice(0, 160),
                        )
                      }
                      placeholder="Enter meta description"

                    />
                  </div>
                </div>
              </div>
            </section>

            <section >
              <div >
                <button
                  type="button"
                  onClick={closeForm}

                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}

                >
                  {saving ? (
                    <FaSpinner  />
                  ) : editingOption ? (
                    <FaEdit  />
                  ) : (
                    <FaPlus  />
                  )}
                  <span>{editingOption ? "Save Changes" : "Create Option"}</span>
                </button>
              </div>
            </section>
          </div>

          <aside >
            <section >
              <div >
                <h2 >
                  Option Preview
                </h2>
              </div>
              <div >
                <div >
                  {editorState.optionType === "ram" ? (
                    <FaMemory  />
                  ) : (
                    <FaHdd  />
                  )}
                </div>
                <div>
                  <h3 >
                    {previewValue}
                  </h3>
                  <div >
                    <span >
                      {previewTypeLabel}
                    </span>
                    <EditorStatusChip
                      label={
                        editorState.status === "inactive" ? "Inactive" : "Active"
                      }
                      tone={previewStatusTone}

                    />
                  </div>
                </div>
                <p >
                  This is how the option will appear.
                </p>
                <div >
                  <div >
                    <span >Slug</span>
                    <span >
                      {previewSlug || "Will be generated"}
                    </span>
                  </div>
                  <div >
                    <span >Sort Order</span>
                    <span >
                      {editorState.sortOrder || "0"}
                    </span>
                  </div>
                  <div >
                    <span >Assignment</span>
                    <span >
                      {editorState.assignMode === "specific"
                        ? "Specific Products"
                        : "All Products"}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            <section >
              <div >
                <h2 >
                  Guidelines
                </h2>
              </div>
              <div >
                {[
                  "Use standard capacity values.",
                  "For RAM: 2 GB, 4 GB, 8 GB, 16 GB, etc.",
                  "For Storage: 64 GB, 128 GB, 256 GB, etc.",
                  "Capacity must be a number.",
                  "Each option should have a unique slug.",
                ].map((item) => (
                  <div key={item} >
                    <FaCheckCircle  />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </section>

            <section >
              <div >
                <h2 >
                  Need Help?
                </h2>
              </div>
              <div >
                <p>Learn how to manage RAM and storage options.</p>
                <button
                  type="button"

                >
                  View Documentation
                </button>
              </div>
            </section>
          </aside>
        </div>
      </div>
    );
  }

  if (activeWorkspaceTab === "categories") {
    const parentCategoryOptions = Array.from(
      new Set(
        categories
          .map((category) => String(category.name || "").trim())
          .filter(Boolean),
      ),
    ).sort((a, b) => a.localeCompare(b));
    const showingFrom =
      filteredCategoryConfigurationRows.length === 0 ? 0 : categoryStartIndex + 1;
    const showingTo = Math.min(
      categoryStartIndex + categoryRowsPerPage,
      filteredCategoryConfigurationRows.length,
    );
    const visiblePages = Array.from(
      { length: categoryTotalPages },
      (_, index) => index + 1,
    ).slice(
      Math.max(0, categoryPage - 2),
      Math.max(0, categoryPage - 2) + 4,
    );

    const editCategoryConfiguration = (row) => {
      if (row.kind === "category") {
        if (row.id) navigate(`/specifications/categories/edit/${row.id}`);
        return;
      }

      if (row.config) {
        handleEditOption({
          type: "RAM",
          label: row.ram,
          slug: row.config.slug || slugifyValue(row.ram),
          status: row.status === "inactive" ? "Inactive" : "Active",
          sortOrder: row.config.sort_order || row.config.sortOrder || 0,
          items: [row.config],
        });
      } else {
        showToast("Unable to edit", "The linked configuration could not be found.", "error");
      }
    };

    return (
      <main className="admin-reference-screen admin-reference-spec-config">
        <div className="admin-reference-heading">
          <div>
            <h1>Categories &amp; configurations</h1>
            <p>Manage product categories and normalized RAM/storage variants.</p>
          </div>
          <div className="admin-reference-heading-actions">
            <button
              type="button"
              className="admin-action-button is-primary"
              onClick={() => navigate("/specifications/categories/create")}
            >
              <FaPlus aria-hidden="true" />
              Add category
            </button>
          </div>
        </div>

        <AdminWorkspaceTabs group="specifications" />

        <nav className="admin-reference-secondary-tabs" aria-label="Memory and storage workspace">
          <button
            type="button"
            className="is-active"
            aria-current="page"
            onClick={() => switchWorkspaceTab("categories")}
          >
            Categories
          </button>
          <button
            type="button"
            onClick={() => switchWorkspaceTab("memory-storage")}
          >
            Memory &amp; storage
          </button>
        </nav>

        {error ? (
          <div className="admin-reference-error" role="alert">
            <FaExclamationCircle aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="admin-reference-toolbar admin-reference-config-toolbar">
          <label className="admin-reference-search">
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search by name, model or SKU..."
              aria-label="Search categories and configurations"
            />
          </label>
          <div className="admin-reference-filters">
            <select
              value={parentCategoryFilter}
              onChange={(event) => setParentCategoryFilter(event.target.value)}
              aria-label="Filter by parent category"
            >
              <option value="all">Parent category: All</option>
              {parentCategoryOptions.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
            <select
              value={categoryStatusFilter}
              onChange={(event) => setCategoryStatusFilter(event.target.value)}
              aria-label="Filter by status"
            >
              <option value="all">Status: All</option>
              <option value="active">Status: Active</option>
              <option value="inactive">Status: Inactive</option>
            </select>
          </div>
          <button
            type="button"
            className="admin-reference-export"
            onClick={exportCategoryConfigurations}
          >
            <FaDownload aria-hidden="true" />
            Export
          </button>
        </div>

        <section className="admin-reference-table-card" aria-label="Categories and configurations">
          <div className="admin-reference-table-scroll">
            <CommonTable className="hooks-table-compact">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Parent</th>
                  <th>Configurations</th>
                  <th>Updated</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {categoriesLoading || loading ? (
                  <tr>
                    <td colSpan="7" className="hooks-table-message">
                      <FaSpinner className="hooks-table-spinner" aria-hidden="true" />
                      Loading categories and configurations...
                    </td>
                  </tr>
                ) : paginatedCategoryConfigurationRows.length ? (
                  paginatedCategoryConfigurationRows.map((row) => (
                    <tr key={row.key}>
                      <td className="hooks-table-config-name">{row.name}</td>
                      <td>{row.type}</td>
                      <td>{row.parent}</td>
                      <td>{row.configuration}</td>
                      <td>{formatWorkspaceDate(row.updatedAt)}</td>
                      <td>
                        <span
                          className={`hooks-table-badge ${row.status === "inactive" ? "hooks-table-badge-purple" : "hooks-table-badge-green"}`}
                        >
                          {row.status === "inactive" ? "Inactive" : "Active"}
                        </span>
                      </td>
                      <td>
                        <div className="hooks-table-actions">
                          <button
                            type="button"
                            onClick={() => editCategoryConfiguration(row)}
                            aria-label={`Edit ${row.name}`}
                            title={`Edit ${row.name}`}
                          >
                            <FaEdit aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="hooks-table-message">
                      No categories or configurations match these filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </CommonTable>
          </div>
          <div className="admin-reference-pagination">
            <span>
              Showing {showingFrom}-{showingTo} of {filteredCategoryConfigurationRows.length.toLocaleString()} records
            </span>
            <div className="admin-reference-pagination-controls">
              <button
                type="button"
                onClick={() => setCategoryPage((page) => Math.max(1, page - 1))}
                disabled={categoryPage === 1}
                aria-label="Previous page"
              >
                <FaChevronLeft aria-hidden="true" />
              </button>
              {visiblePages.map((page) => (
                <button
                  key={page}
                  type="button"
                  className={page === categoryPage ? "is-active" : ""}
                  aria-current={page === categoryPage ? "page" : undefined}
                  onClick={() => setCategoryPage(page)}
                >
                  {page}
                </button>
              ))}
              {categoryTotalPages > visiblePages[visiblePages.length - 1] ? <span>…</span> : null}
              <button
                type="button"
                onClick={() => setCategoryPage((page) => Math.min(categoryTotalPages, page + 1))}
                disabled={categoryPage === categoryTotalPages}
                aria-label="Next page"
              >
                <FaChevronRight aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="admin-reference-screen admin-reference-spec-config admin-reference-memory-view">
      <div className="admin-reference-toast-stack" aria-live="polite">
        {toasts.map((toast) => (
          <div className={`admin-reference-toast is-${toast.type}`} key={toast.id}>
            {toast.type === "success" ? (
              <FaCheckCircle aria-hidden="true" />
            ) : (
              <FaExclamationCircle aria-hidden="true" />
            )}
            <div>
              <strong>{toast.title}</strong>
              <span>{toast.message}</span>
            </div>
            <button type="button" onClick={() => removeToast(toast.id)} aria-label="Dismiss notification">
              <FaTimes aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>

      <div className="admin-reference-heading">
        <div>
          <h1>Memory &amp; storage configurations</h1>
          <p>Manage standard RAM, internal storage and memory combinations.</p>
        </div>
        <div className="admin-reference-heading-actions">
          <button
            type="button"
            className="admin-action-button is-primary"
            onClick={() => handleAddNew(activeTab === "storage" ? "storage" : "ram")}
          >
            <FaPlus aria-hidden="true" />
            Add configuration
          </button>
        </div>
      </div>

      <AdminWorkspaceTabs group="specifications" />

      <nav className="admin-reference-secondary-tabs" aria-label="Memory and storage options">
        {[
          { id: "ram", label: "RAM options" },
          { id: "storage", label: "Storage options" },
          { id: "combined", label: "Combined configurations" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={activeTab === tab.id ? "is-active" : ""}
            aria-current={activeTab === tab.id ? "page" : undefined}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {error ? (
        <div className="admin-reference-error" role="alert">
          <FaExclamationCircle aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="admin-reference-toolbar admin-reference-config-toolbar">
        <label className="admin-reference-search">
          <FaSearch aria-hidden="true" />
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search by name, model or SKU..."
            aria-label="Search memory and storage configurations"
          />
        </label>
        <div className="admin-reference-filters">
          <select
            value={productTypeFilter}
            onChange={(event) => setProductTypeFilter(event.target.value)}
            aria-label="Filter by product type"
          >
            {PRODUCT_TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.value === "all" ? "Type: All" : option.label}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
          >
            <option value="active">Status: Active</option>
            <option value="inactive">Status: Inactive</option>
            <option value="all">Status: All</option>
          </select>
        </div>
        <button type="button" className="admin-reference-export" onClick={exportOptions}>
          <FaDownload aria-hidden="true" />
          Export
        </button>
      </div>

      <section className="admin-reference-table-card" aria-label="Memory and storage configurations">
        <div className="admin-reference-table-scroll">
          <CommonTable className="hooks-table-compact">
            <thead>
              <tr>
                <th>Configuration</th>
                <th>Type</th>
                <th>Display label</th>
                <th>Sort order</th>
                <th>Products using</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="hooks-table-message">
                    <FaSpinner className="hooks-table-spinner" aria-hidden="true" />
                    Loading configurations...
                  </td>
                </tr>
              ) : paginatedOptions.length ? (
                paginatedOptions.map((option) => (
                  <tr key={option.key || `${activeTab}-${option.label}`}>
                    <td className="hooks-table-config-name">{option.label}</td>
                    <td>{option.type}</td>
                    <td>{option.displayLabel}</td>
                    <td>{option.sortOrder}</td>
                    <td>
                      {option.products == null || !Number.isFinite(Number(option.products))
                        ? "-"
                        : Number(option.products).toLocaleString()}
                    </td>
                    <td>
                      <span className={`hooks-table-badge ${option.status === "Inactive" ? "hooks-table-badge-purple" : "hooks-table-badge-green"}`}>
                        {option.status}
                      </span>
                    </td>
                    <td>
                      <div className="hooks-table-actions">
                        <button
                          type="button"
                          onClick={() =>
                            handleEditOption(
                              option.type === "Combined"
                                ? { ...option, type: "RAM", label: option.config.ram }
                                : option,
                            )
                          }
                          aria-label={`Edit ${option.label}`}
                          title="Edit configuration"
                          disabled={saving}
                        >
                          <FaEdit aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="hooks-table-action-danger"
                          onClick={() => handleDeleteOption(option)}
                          aria-label={`Delete ${option.label}`}
                          title="Delete configuration"
                          disabled={saving}
                        >
                          <FaTrash aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="hooks-table-message">
                    No configurations match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </CommonTable>
        </div>
        <div className="admin-reference-pagination">
          <span>
            Showing {filteredOptions.length ? startIndex + 1 : 0}-
            {Math.min(startIndex + itemsPerPage, filteredOptions.length)} of {filteredOptions.length.toLocaleString()} records
          </span>
          <div className="admin-reference-pagination-controls">
            <button
              type="button"
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              disabled={currentPageSafe === 1}
              aria-label="Previous page"
            >
              <FaChevronLeft aria-hidden="true" />
            </button>
            {Array.from({ length: totalPages }, (_, index) => index + 1)
              .slice(Math.max(0, currentPageSafe - 2), Math.max(0, currentPageSafe - 2) + 4)
              .map((page) => (
                <button
                  key={page}
                  type="button"
                  className={page === currentPageSafe ? "is-active" : ""}
                  aria-current={page === currentPageSafe ? "page" : undefined}
                  onClick={() => setCurrentPage(page)}
                >
                  {page}
                </button>
              ))}
            {currentPageSafe + 2 < totalPages ? <span>...</span> : null}
            {currentPageSafe + 2 < totalPages ? (
              <button type="button" onClick={() => setCurrentPage(totalPages)}>
                {totalPages}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
              disabled={currentPageSafe === totalPages}
              aria-label="Next page"
            >
              <FaChevronRight aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </main>
  );
};

export default RamStorageConfig;
