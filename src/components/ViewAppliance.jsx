import CommonTable from "./Ui/CommonTable";
import "./ViewAppliance.css";
import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  FaPlus,
  FaEdit,
  FaTrash,
  FaEye,
  FaSearch,
  FaCalendarAlt,
  FaCheckCircle,
  FaExclamationCircle,
  FaSpinner,
  FaDownload,
  FaTimes,
  FaEyeSlash,
  FaTv,
} from "react-icons/fa";
import Cookies from "js-cookie";
import { buildUrl } from "../api";
import { requestDeleteApproval } from "../utils/deleteApproval";

const ViewTVs = () => {
  const [appliances, setAppliances] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [brandFilter, setBrandFilter] = useState("all");
  const [panelTypeFilter, setPanelTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [toasts, setToasts] = useState([]);
  const [importFile, setImportFile] = useState(null);
  const [importPreview, setImportPreview] = useState(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [importExportMenuOpen, setImportExportMenuOpen] = useState(false);
  const [selectedTvIds, setSelectedTvIds] = useState(() => new Set());
  const [bulkActionLoading, setBulkActionLoading] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const itemsPerPage = 5;

  useEffect(() => {
    const seededSearch = location.state?.searchTerm;
    if (typeof seededSearch === "string" && seededSearch.trim()) {
      setSearchTerm(seededSearch.trim());
    }
    const seededStatus = location.state?.statusFilter;
    if (["all", "published", "upcoming", "unpublished"].includes(seededStatus)) {
      setStatusFilter(seededStatus);
      setCurrentPage(1);
    }
  }, [location.key, location.state]);

  const asObject = (value) =>
    value && typeof value === "object" && !Array.isArray(value) ? value : {};

  const resolveTvId = (tv) =>
    tv?.product_id ||
    tv?.id ||
    tv?._id ||
    tv?.product?.id ||
    tv?.product?.product_id ||
    null;

  const formatScalar = (value) => {
    if (value === null || value === undefined || value === "") return "N/A";
    if (Array.isArray(value)) {
      return value.length ? value.join(", ") : "N/A";
    }
    if (typeof value === "object") {
      try {
        return JSON.stringify(value);
      } catch {
        return "N/A";
      }
    }
    return String(value);
  };

  const resolveImageUrl = (value) => {
    if (typeof value === "string") return value.trim();
    const image = asObject(value);
    return String(
      image.image_url || image.url || image.secure_url || image.src || "",
    ).trim();
  };

  // Fetch appliances from API
  useEffect(() => {
    const fetchAppliances = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = Cookies.get("authToken");
        const res = await fetch(buildUrl("/api/tv"), {
          method: "GET",
          headers: {
            Authorization: token ? `Bearer ${token}` : undefined,
            "Content-Type": "application/json",
          },
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        let rows = [];
        if (Array.isArray(data)) rows = data;
        else if (data && Array.isArray(data.tvs)) rows = data.tvs;
        else if (data && Array.isArray(data.data)) rows = data.data;
        else rows = data.tvs || [];

        // Process tv rows with support for both legacy and current payloads.
        const processedAppliances = rows.map((appliance) => {
          const keySpecs = asObject(appliance.key_specs_json);
          const display = asObject(appliance.display_json);
          const performance = asObject(appliance.video_engine_json);
          const audio = asObject(appliance.audio_json);
          const smartTv = asObject(appliance.smart_tv_json);
          const power = asObject(appliance.power_json);
          const physical = asObject(appliance.physical_json);
          const dimensionsJson = asObject(appliance.dimensions_json);
          const designJson = asObject(appliance.design_json);
          const warranty = asObject(appliance.warranty_json);
          const details = asObject(appliance.product_details_json);
          const basicInfo = asObject(appliance.basic_info_json);

          const physicalDetails = {
            ...physical,
            ...dimensionsJson,
            ...designJson,
          };

          const rawFeatures = Array.isArray(appliance.features)
            ? appliance.features
            : Array.isArray(smartTv.smart_features)
              ? smartTv.smart_features
              : Array.isArray(smartTv.supported_apps)
                ? smartTv.supported_apps
                : [];

          const id = resolveTvId(appliance);
          const rawVariants = Array.isArray(appliance.variants)
            ? appliance.variants
            : Array.isArray(appliance.variants_json)
              ? appliance.variants_json
              : [];
          const normalizedVariants = rawVariants.map((row, index) => {
            const variant = asObject(row);
            const stores = Array.isArray(variant.store_prices)
              ? variant.store_prices
              : Array.isArray(variant.stores)
                ? variant.stores
                : [];
            const images = Array.isArray(variant.images)
              ? variant.images
              : Array.isArray(variant.images_json)
                ? variant.images_json
                : [];
            return {
              variant_id: variant.variant_id || variant.id || index + 1,
              variant_key:
                variant.variant_key ||
                variant.screen_size ||
                `tv_variant_${index + 1}`,
              attributes: asObject(variant.attributes),
              screen_size:
                variant.screen_size ||
                variant.size ||
                variant.variant_key ||
                "",
              base_price:
                variant.base_price !== undefined && variant.base_price !== null
                  ? Number(variant.base_price)
                  : null,
              store_prices: stores
                .map((store) => ({
                  store_name: store?.store_name || store?.store || "",
                  price:
                    store?.price !== undefined && store?.price !== null
                      ? Number(store.price)
                      : null,
                }))
                .filter((store) => store.store_name),
              images: images.map(resolveImageUrl).filter(Boolean),
            };
          });
          const variantSizes = Array.from(
            new Set(
              normalizedVariants
                .map((variant) => String(variant.screen_size || "").trim())
                .filter(Boolean),
            ),
          );
          const variantPrices = normalizedVariants
            .flatMap((variant) => [
              variant.base_price,
              ...(variant.store_prices || []).map((store) => store.price),
            ])
            .filter(
              (price) =>
                typeof price === "number" &&
                Number.isFinite(price) &&
                price > 0,
            );
          const minVariantPrice = variantPrices.length
            ? Math.min(...variantPrices)
            : null;
          const productImages = Array.isArray(appliance.images)
            ? appliance.images
            : Array.isArray(appliance.images_json)
              ? appliance.images_json
              : [];
          const heroImage =
            [
              ...productImages,
              appliance.image_url,
              appliance.image,
              ...normalizedVariants.flatMap((variant) => variant.images),
            ]
              .map(resolveImageUrl)
              .find(Boolean) || "";

          const applianceTypeRaw =
            appliance.category ||
            appliance.appliance_type ||
            appliance.applianceType ||
            appliance.product_type;

          const type =
            keySpecs.panel_type ||
            display.panel_type ||
            keySpecs.resolution ||
            display.resolution ||
            "N/A";
          const panelType = keySpecs.panel_type || display.panel_type || "N/A";
          const capacity =
            keySpecs.screen_size ||
            display.screen_size ||
            keySpecs.size ||
            display.size ||
            (variantSizes.length ? variantSizes.join(", ") : "") ||
            "N/A";
          const motor =
            keySpecs.refresh_rate ||
            display.refresh_rate ||
            performance.refresh_rate ||
            "N/A";
          const energyRating =
            power.energy_rating || performance.energy_rating || "N/A";
          const waterConsumption =
            audio.output_power || keySpecs.audio_output || "N/A";

          const width =
            physicalDetails.width || physicalDetails.width_without_stand || "";
          const height =
            physicalDetails.height ||
            physicalDetails.height_without_stand ||
            "";
          const depth =
            physicalDetails.depth || physicalDetails.depth_without_stand || "";
          const dimensions =
            width || height || depth
              ? `${width || "-"} × ${height || "-"} × ${depth || "-"}`
              : "N/A";

          return {
            id,
            editId: id,
            name: appliance.product_name || appliance.name || "Unnamed TV",
            brand: appliance.brand_name || appliance.brand || "Unknown",
            model:
              appliance.model_number ||
              appliance.model ||
              basicInfo.model_number ||
              "N/A",
            applianceType:
              applianceTypeRaw && String(applianceTypeRaw).trim()
                ? String(applianceTypeRaw)
                    .replace(/_/g, " ")
                    .replace(/\b\w/g, (l) => l.toUpperCase())
                : "Television",
            type: formatScalar(type),
            panelType: formatScalar(panelType),
            motor: formatScalar(motor),
            capacity: formatScalar(capacity),
            variantCount: normalizedVariants.length,
            variantSizes,
            minPrice: minVariantPrice,
            energyRating: formatScalar(energyRating),
            waterConsumption: formatScalar(waterConsumption),
            dimensions: formatScalar(dimensions),
            weight: formatScalar(
              physicalDetails.weight || physicalDetails.weight_without_stand,
            ),
            motorWarranty: formatScalar(
              warranty.panel_warranty ||
                warranty.panel ||
                warranty.installation,
            ),
            productWarranty: formatScalar(
              warranty.product_warranty || warranty.product,
            ),
            releaseYear: formatScalar(
              appliance.release_year ||
                details.launch_year ||
                basicInfo.launch_year,
            ),
            country: formatScalar(
              appliance.country_of_origin ||
                details.country_of_origin ||
                warranty.country_of_origin,
            ),
            features: rawFeatures,
            published: Boolean(
              appliance.is_published ??
              appliance.published ??
              appliance.publish,
            ),
            launch_date: appliance.launch_date || appliance.created_at || appliance.updated_at || null,
            variants: normalizedVariants,
            heroImage,
            raw: appliance,
          };
        });
        setAppliances(processedAppliances);
        showToast("Success", "Televisions loaded successfully", "success");
      } catch (err) {
        console.error("Failed to fetch TVs:", err);
        setError(err.message || "Failed to load televisions");
        showToast("Error", "Failed to load televisions", "error");
      } finally {
        setLoading(false);
      }
    };

    fetchAppliances();
  }, []);

  // Toast system
  const showToast = (title, message, type = "success") => {
    const id = Date.now();
    const newToast = { id, title, message, type };
    setToasts((prev) => [...prev, newToast]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 5000);
  };

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  };

  const normalizeFilterValue = (value) =>
    String(value || "")
      .trim()
      .toLowerCase();

  const getTvScreenSizes = (television) => {
    const variantSizes = Array.isArray(television.variantSizes)
      ? television.variantSizes.filter(Boolean)
      : [];
    if (variantSizes.length) return variantSizes;
    return television.capacity && television.capacity !== "N/A"
      ? [television.capacity]
      : [];
  };

  const isUpcomingAppliance = (appliance) => {
    if (appliance.published || !appliance.launch_date) return false;
    const launchDate = new Date(appliance.launch_date);
    return Number.isFinite(launchDate.getTime()) && launchDate > new Date();
  };

  // Filter and sort televisions
  const filteredAndSortedAppliances = appliances
    .filter((appliance) => {
      // Status filter
      if (statusFilter === "all") return true;
      if (statusFilter === "published") return appliance.published;
      if (statusFilter === "upcoming") return isUpcomingAppliance(appliance);
      if (statusFilter === "unpublished") return !appliance.published && !isUpcomingAppliance(appliance);
      return true;
    })
    .filter((appliance) => {
      if (brandFilter === "all") return true;
      return normalizeFilterValue(appliance.brand) === brandFilter;
    })
    .filter((appliance) => {
      if (panelTypeFilter === "all") return true;
      return normalizeFilterValue(appliance.panelType) === panelTypeFilter;
    })
    .filter(
      (appliance) =>
        normalizeFilterValue(appliance.name).includes(
          normalizeFilterValue(searchTerm),
        ) ||
        normalizeFilterValue(appliance.brand).includes(
          normalizeFilterValue(searchTerm),
        ) ||
        normalizeFilterValue(appliance.model).includes(
          normalizeFilterValue(searchTerm),
        ) ||
        normalizeFilterValue(appliance.panelType).includes(
          normalizeFilterValue(searchTerm),
        ) ||
        getTvScreenSizes(appliance).some((screenSize) =>
          normalizeFilterValue(screenSize).includes(
            normalizeFilterValue(searchTerm),
          ),
        ),
    )
    .sort((a, b) => {
      if (sortBy === "newest") {
        return new Date(b.launch_date) - new Date(a.launch_date);
      }
      if (sortBy === "oldest") {
        return new Date(a.launch_date) - new Date(b.launch_date);
      }
      if (sortBy === "name") {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === "brand") {
        return a.brand.localeCompare(b.brand);
      }
      if (sortBy === "screen-size") {
        const aCap = parseFloat(a.capacity) || 0;
        const bCap = parseFloat(b.capacity) || 0;
        return bCap - aCap;
      }
      if (sortBy === "panel-type") {
        return a.panelType.localeCompare(b.panelType);
      }
      return 0;
    });

  const brandOptions = [...new Set(appliances.map((tv) => tv.brand))]
    .filter((brand) => brand && brand !== "Unknown")
    .sort((a, b) => a.localeCompare(b));
  const panelTypeOptions = [...new Set(appliances.map((tv) => tv.panelType))]
    .filter((panelType) => panelType && panelType !== "N/A")
    .sort((a, b) => a.localeCompare(b));
  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    statusFilter !== "all" ||
    brandFilter !== "all" ||
    panelTypeFilter !== "all";

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
    setBrandFilter("all");
    setPanelTypeFilter("all");
    setSortBy("newest");
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchTerm,
    statusFilter,
    brandFilter,
    panelTypeFilter,
    sortBy,
  ]);

  // Pagination
  const totalPages = Math.ceil(
    filteredAndSortedAppliances.length / itemsPerPage,
  );
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedAppliances = filteredAndSortedAppliances.slice(
    startIndex,
    startIndex + itemsPerPage,
  );
  const paginatedTvIds = paginatedAppliances
    .map((appliance) => resolveTvId(appliance))
    .filter(Boolean);
  const selectedTvCount = selectedTvIds.size;
  const runBulkPublish = async (published) => {
    const ids = Array.from(selectedTvIds);
    if (!ids.length) return;
    setBulkActionLoading(true);
    try {
      const token = Cookies.get("authToken");
      const results = await Promise.all(
        ids.map((id) =>
          fetch(buildUrl(`/api/products/${id}/publish`), {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Authorization: token ? `Bearer ${token}` : "",
            },
            body: JSON.stringify({ id, is_published: published }),
          }).then(async (response) => {
            if (!response.ok) throw new Error(`Failed to update TV ${id}`);
            return response;
          }),
        ),
      );
      void results;
      setAppliances((previous) =>
        previous.map((appliance) =>
          selectedTvIds.has(resolveTvId(appliance))
            ? { ...appliance, published }
            : appliance,
        ),
      );
      setSelectedTvIds(new Set());
      showToast(
        "Status updated",
        `${ids.length} TV${ids.length === 1 ? "" : "s"} ${published ? "published" : "unpublished"}.`,
        "success",
      );
    } catch (actionError) {
      showToast("Bulk action failed", actionError.message, "error");
    } finally {
      setBulkActionLoading(false);
    }
  };

  const runBulkDelete = async () => {
    const selected = appliances.filter((appliance) =>
      selectedTvIds.has(resolveTvId(appliance)),
    );
    if (!selected.length) return;
    const deleteApproval = requestDeleteApproval({
      itemName: `${selected.length} selected TV${selected.length === 1 ? "" : "s"}`,
      itemLabel: "TVs",
    });
    if (!deleteApproval) return;
    if (deleteApproval.error) {
      showToast("Delete blocked", deleteApproval.error, "error");
      return;
    }
    setBulkActionLoading(true);
    try {
      const token = Cookies.get("authToken");
      for (const appliance of selected) {
        const id = resolveTvId(appliance);
        const response = await fetch(buildUrl(`/api/tvs/${id}`), {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: token ? `Bearer ${token}` : "",
          },
          body: JSON.stringify(deleteApproval),
        });
        if (!response.ok) throw new Error(`Failed to delete ${appliance.name}`);
      }
      const deletedIds = new Set(
        selected.map((appliance) => resolveTvId(appliance)),
      );
      setAppliances((previous) =>
        previous.filter((appliance) => !deletedIds.has(resolveTvId(appliance))),
      );
      setSelectedTvIds(new Set());
      showToast(
        "TVs deleted",
        `${selected.length} TV${selected.length === 1 ? "" : "s"} deleted successfully.`,
        "success",
      );
    } catch (actionError) {
      showToast("Bulk delete failed", actionError.message, "error");
    } finally {
      setBulkActionLoading(false);
    }
  };

  // Handle delete
  const handleDelete = async (id, name) => {
    const deleteApproval = requestDeleteApproval({
      itemName: name,
      itemLabel: "TV",
    });
    if (!deleteApproval) return;
    if (deleteApproval.error) {
      showToast("Delete Blocked", deleteApproval.error, "error");
      return;
    }

    try {
      const token = Cookies.get("authToken");
      const res = await fetch(buildUrl(`/api/tvs/${id}`), {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: JSON.stringify(deleteApproval),
      });

      if (!res.ok) {
        const errorBody = await res.json().catch(() => ({}));
        throw new Error(
          errorBody.message || errorBody.error || "Delete failed",
        );
      }

      setAppliances(appliances.filter((appliance) => appliance.id !== id));
      showToast("Success", `"${name}" deleted successfully`, "success");
    } catch (err) {
      console.error("Delete error:", err);
      showToast("Error", `Failed to delete "${name}"`, "error");
    }
  };

  // Toggle publish status
  const togglePublish = async (appliance) => {
    try {
      const token = Cookies.get("authToken");
      const newPublished = !appliance.published;

      const resolvedId =
        appliance.id || appliance.raw?.product_id || appliance.raw?.id || null;

      if (!resolvedId) {
        console.error("togglePublish: missing id for appliance", appliance);
        showToast("Error", "Missing TV id, cannot update", "error");
        return;
      }

      // Decode user id from JWT token
      const parseJwt = (t) => {
        try {
          const base64Url = t.split(".")[1];
          const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
          const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
          const jsonPayload = decodeURIComponent(
            atob(padded)
              .split("")
              .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
              .join(""),
          );
          return JSON.parse(jsonPayload);
        } catch (e) {
          return null;
        }
      };

      const payload = token ? parseJwt(token) : null;
      const userId =
        payload?.id ||
        payload?._id ||
        payload?.userId ||
        payload?.user_id ||
        null;

      const body = {
        id: resolvedId,
        is_published: newPublished,
        published_by: userId,
      };

      const res = await fetch(buildUrl(`/api/products/${resolvedId}/publish`), {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(`Update failed${errText ? ": " + errText : ""}`);
      }

      const data = await res.json().catch(() => null);
      const updatedPublished =
        (data && (data.data?.is_published ?? data.is_published)) ??
        newPublished;

      setAppliances((prev) =>
        prev.map((a) =>
          (a.id || a.raw?.product_id) === resolvedId
            ? { ...a, published: updatedPublished }
            : a,
        ),
      );

      showToast(
        "Success",
        `"${appliance.name}" ${updatedPublished ? "published" : "unpublished"}`,
        "success",
      );
    } catch (err) {
      console.error("Publish toggle error:", err);
      showToast("Error", "Failed to update status", "error");
    }
  };

  // Export function
  const handleExport = async (publishedOnly = false) => {
    try {
      const token = Cookies.get("authToken");
      const res = await fetch(buildUrl("/api/home-appliances/export"), {
        method: "GET",
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      });

      if (!res.ok) throw new Error("Export failed");

      const data = await res.json();
      const exportData = publishedOnly
        ? data.filter((item) => item.is_published || item.published)
        : data;

      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: "application/json",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `home-appliances-export-${
        new Date().toISOString().split("T")[0]
      }.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      showToast(
        "Export Successful",
        `${exportData.length} TVs exported`,
        "success",
      );
    } catch (error) {
      console.error("Export error:", error);
      showToast("Export Failed", "Failed to export TVs", "error");
    }
  };

  // Import function
  const handleImportPreview = async (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      showToast(
        "Invalid file",
        "TV imports require an .xlsx workbook.",
        "error",
      );
      return;
    }

    try {
      setImportLoading(true);
      setImportFile(file);
      const token = Cookies.get("authToken");
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(buildUrl("/api/import/tvs?preview=true"), {
        method: "POST",
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: formData,
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(body.message || body.error || "Preview failed");
      setImportPreview(body);
      setImportModalOpen(true);
    } catch (error) {
      console.error("Import error:", error);
      showToast(
        "Preview Failed",
        error.message || "Failed to preview TVs",
        "error",
      );
    } finally {
      setImportLoading(false);
    }
  };

  const downloadImportTemplate = async () => {
    try {
      const token = Cookies.get("authToken");
      const res = await fetch(buildUrl("/api/import/tvs/template"), {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("Template download failed");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "MobilesX_TV_Import_Template.xlsx";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Template download error:", error);
      showToast("Template Download Failed", error.message, "error");
    }
  };

  const confirmImport = async () => {
    if (!importFile) return;
    try {
      setImportLoading(true);
      const formData = new FormData();
      formData.append("file", importFile);
      const token = Cookies.get("authToken");
      const res = await fetch(buildUrl("/api/import/tvs"), {
        method: "POST",
        headers: { Authorization: token ? `Bearer ${token}` : "" },
        body: formData,
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(body.message || body.error || "Import failed");
      setImportModalOpen(false);
      showToast(
        "Import Complete",
        `${body.summary?.ready || 0} TVs imported`,
        "success",
      );
      window.location.reload();
    } catch (error) {
      showToast(
        "Import Failed",
        error.message || "Failed to import TVs",
        "error",
      );
    } finally {
      setImportLoading(false);
    }
  };

  // Stats
  const totalAppliances = appliances.length;
  const publishedAppliances = appliances.filter((a) => a.published).length;
  const unpublishedAppliances = appliances.filter((a) => !a.published).length;
  const upcomingAppliances = appliances.filter(isUpcomingAppliance).length;
  const draftAppliances = Math.max(0, unpublishedAppliances - upcomingAppliances);

  return (
    <div className="tv-inventory-page admin-inventory-page">
      <div className="tv-inventory-toasts" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div className={"tv-inventory-toast is-" + toast.type} key={toast.id}>
            {toast.type === "success" ? <FaCheckCircle /> : <FaExclamationCircle />}
            <div><strong>{toast.title}</strong><span>{toast.message}</span></div>
            <button type="button" onClick={() => removeToast(toast.id)} aria-label="Dismiss notification"><FaTimes /></button>
          </div>
        ))}
      </div>

      <nav className="admin-inventory-breadcrumb" aria-label="Breadcrumb">
        <span>Admin</span><i>/</i><span>Products</span><i>/</i><span>TVs</span><i>/</i><strong>Inventory</strong>
      </nav>

      <input
        id="tv-inventory-import-file"
        type="file"
        accept=".xlsx"
        className="tv-inventory-file-input"
        onChange={(event) => handleImportPreview(event.target.files?.[0])}
      />

      {importModalOpen && importPreview ? (
        <div className="tv-inventory-modal-backdrop" role="presentation">
          <section className="tv-inventory-modal" role="dialog" aria-modal="true" aria-labelledby="tv-import-title">
            <header className="tv-inventory-modal-header">
              <div><h2 id="tv-import-title">Import TV Excel</h2><p>Review televisions, variants, and store prices before importing.</p></div>
              <button type="button" onClick={() => setImportModalOpen(false)} aria-label="Close import preview"><FaTimes /></button>
            </header>
            <div className="tv-inventory-import-summary">
              {[
                ["Total", importPreview.summary?.total_rows],
                ["New", importPreview.summary?.new],
                ["Duplicate", importPreview.summary?.duplicate],
                ["Conflict", importPreview.summary?.model_match_date_conflict],
                ["Possible", importPreview.summary?.possible_duplicate],
                ["Invalid", importPreview.summary?.invalid],
              ].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value || 0}</strong></div>)}
            </div>
            <div className="tv-inventory-modal-table">
              <CommonTable>
                <thead><tr>{["Row", "Brand", "Product", "Model", "Category", "Launch date", "Variants", "Store prices", "Images", "Result", "Reason"].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead>
                <tbody>{(importPreview.rows || []).map((row) => (
                  <tr key={row.row}>
                    <td>{row.row}</td><td>{row.brand_name || "-"}</td><td>{row.product_name || "-"}</td><td>{row.model || "-"}</td><td>{row.category || "-"}</td><td>{row.launch_date || "-"}</td><td>{row.variants ?? "-"}</td><td>{row.store_prices ?? "-"}</td><td>{row.images ?? "-"}</td><td>{row.status}</td><td>{row.reason || "Ready"}</td>
                  </tr>
                ))}</tbody>
              </CommonTable>
            </div>
            {(importPreview.sheets?.variants?.length || importPreview.sheets?.store_prices?.length) ? (
              <div className="tv-inventory-import-extra">
                {importPreview.sheets?.variants?.length ? (
                  <section>
                    <h3>Variants ({importPreview.sheets.variants.length})</h3>
                    <CommonTable>
                      <thead><tr>{["Row", "Brand", "Product", "Model", "Variant", "Base price"].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead>
                      <tbody>{importPreview.sheets.variants.map((row) => <tr key={`variant-${row.rowNumber}`}><td>{row.rowNumber}</td><td>{row.brandName || "-"}</td><td>{row.productName || "-"}</td><td>{row.model || "-"}</td><td>{row.variantKey || "-"}</td><td>{row.basePrice ?? "-"}</td></tr>)}</tbody>
                    </CommonTable>
                  </section>
                ) : null}
                {importPreview.sheets?.store_prices?.length ? (
                  <section>
                    <h3>Store prices ({importPreview.sheets.store_prices.length})</h3>
                    <CommonTable>
                      <thead><tr>{["Row", "Brand", "Product", "Variant", "Store", "Price", "Status"].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead>
                      <tbody>{importPreview.sheets.store_prices.map((row) => <tr key={`price-${row.rowNumber}`}><td>{row.rowNumber}</td><td>{row.brandName || "-"}</td><td>{row.productName || "-"}</td><td>{row.variantKey || "-"}</td><td>{row.storeName || "-"}</td><td>{row.price ?? "-"}</td><td>{row.priceStatus}</td></tr>)}</tbody>
                    </CommonTable>
                  </section>
                ) : null}
              </div>
            ) : null}
            <footer className="tv-inventory-modal-actions">
              <button type="button" onClick={() => setImportModalOpen(false)}>Cancel</button>
              <button type="button" onClick={confirmImport} disabled={importLoading || !(importPreview.summary?.new > 0)}>
                {importLoading ? "Importing..." : "Import " + (importPreview.summary?.new || 0) + " new TVs"}
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      <section className="admin-inventory-overview">
        <div className="admin-inventory-heading">
          <div className="admin-inventory-heading-copy">
            <h1>TV &amp; appliance inventory</h1>
            <p>Manage television and home-appliance catalogue records.</p>
          </div>
          <button className="admin-inventory-primary-button" type="button" onClick={() => navigate("/products/tvs/create")}><FaPlus /> Add TV</button>
        </div>

        <div className="admin-inventory-stat-grid">
          <article className="admin-inventory-stat-card"><span className="admin-inventory-stat-icon is-blue"><FaTv /></span><span className="admin-inventory-stat-copy"><span>{totalAppliances.toLocaleString()}</span><small>Televisions</small></span></article>
          <article className="admin-inventory-stat-card"><span className="admin-inventory-stat-icon is-green"><FaCheckCircle /></span><span className="admin-inventory-stat-copy"><span>{publishedAppliances.toLocaleString()}</span><small>Published</small></span></article>
          <article className="admin-inventory-stat-card"><span className="admin-inventory-stat-icon is-orange"><FaEyeSlash /></span><span className="admin-inventory-stat-copy"><span>{draftAppliances.toLocaleString()}</span><small>Drafts</small></span></article>
          <article className="admin-inventory-stat-card"><span className="admin-inventory-stat-icon is-purple"><FaCalendarAlt /></span><span className="admin-inventory-stat-copy"><span>{upcomingAppliances.toLocaleString()}</span><small>Upcoming</small></span></article>
        </div>
      </section>

      <nav className="admin-inventory-category-nav" aria-label="Product category">
        {[
          ["All Products", "/products"],
          ["Smartphones", "/products/smartphones/inventory"],
          ["Laptops", "/products/laptops/inventory"],
          ["TVs & Appliances", "/products/tvs/inventory"],
          ["Cameras", null],
          ["Audio", null],
          ["Home Appliances", "/products/homeappliances/inventory"],
          ["Other Devices", null],
        ].map(([label, path]) => (
          <button key={label} className={label === "TVs & Appliances" ? "is-active" : ""} type="button" onClick={() => path && navigate(path)} aria-current={label === "TVs & Appliances" ? "page" : undefined} disabled={!path}>{label}</button>
        ))}
      </nav>

      <nav className="admin-inventory-tools-nav" aria-label="TV inventory tools">
        <button className={statusFilter === "all" ? "is-active" : ""} type="button" aria-current={statusFilter === "all" ? "page" : undefined} onClick={() => { setStatusFilter("all"); setCurrentPage(1); }}>Inventory</button>
        <button type="button" onClick={() => navigate("/products/tvs/create")}>Create Product</button>
        <button type="button" className={statusFilter === "upcoming" ? "is-active" : ""} aria-current={statusFilter === "upcoming" ? "page" : undefined} onClick={() => { setStatusFilter("upcoming"); setCurrentPage(1); }}>Upcoming</button>
        <div className="tv-inventory-tool-menu">
          <button type="button" aria-expanded={importExportMenuOpen} onClick={() => setImportExportMenuOpen((open) => !open)}>Import / Export</button>
          {importExportMenuOpen ? (
            <div className="tv-inventory-tool-menu-popover">
              <button type="button" onClick={() => { setImportExportMenuOpen(false); document.getElementById("tv-inventory-import-file")?.click(); }}>Import TVs</button>
              <button type="button" onClick={() => { setImportExportMenuOpen(false); downloadImportTemplate(); }}>Download template</button>
              <button type="button" onClick={() => { setImportExportMenuOpen(false); handleExport(); }}>Export catalogue</button>
            </div>
          ) : null}
        </div>
        <button type="button" onClick={() => navigate("/merchant-product-sync")}>Merchant Sync</button>
        <button type="button" disabled>Ratings</button>
        <button type="button" onClick={() => setSelectedTvIds(new Set(paginatedTvIds))}>Bulk Update</button>
        <button type="button" disabled>Price Tracking</button>
        <button type="button" onClick={() => navigate("/reports/productpublishstatus")}>Publish Status</button>
        <button type="button" disabled>Recycle Bin</button>
      </nav>

      {error ? <div className="admin-inventory-error"><FaExclamationCircle />{error}</div> : null}

      <section className="admin-inventory-controls">
        <div className="admin-inventory-filter-row">
          <label className="admin-inventory-search"><FaSearch aria-hidden="true" /><input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search by name, model or SKU..." /></label>
          <select className="admin-inventory-select" value={brandFilter} onChange={(event) => setBrandFilter(event.target.value)} aria-label="Filter by brand">
            <option value="all">Brand: All</option>{brandOptions.map((brand) => <option key={brand} value={normalizeFilterValue(brand)}>{brand}</option>)}
          </select>
          <select className="admin-inventory-select" value={panelTypeFilter} onChange={(event) => setPanelTypeFilter(event.target.value)} aria-label="Filter by display type">
            <option value="all">Display type: All</option>{panelTypeOptions.map((panelType) => <option key={panelType} value={normalizeFilterValue(panelType)}>{panelType}</option>)}
          </select>
          <select className="admin-inventory-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status">
            <option value="all">Status: All</option><option value="published">Published</option><option value="unpublished">Drafts</option><option value="upcoming">Upcoming</option>
          </select>
          {hasActiveFilters ? <button className="admin-inventory-secondary-button" type="button" onClick={clearFilters}><FaTimes /> Reset</button> : null}
          <button className="admin-inventory-export-button" type="button" onClick={() => handleExport()}><FaDownload /> Export</button>
        </div>
        {selectedTvCount > 0 ? (
          <div className="tv-inventory-bulk-actions">
            <span>{selectedTvCount} selected</span>
            <button type="button" onClick={() => runBulkPublish(true)} disabled={bulkActionLoading}><FaEye /> Publish</button>
            <button type="button" onClick={() => runBulkPublish(false)} disabled={bulkActionLoading}><FaEyeSlash /> Unpublish</button>
            <button type="button" onClick={runBulkDelete} disabled={bulkActionLoading}><FaTrash /> Delete</button>
          </div>
        ) : null}
      </section>

      <section className="admin-inventory-table-panel">
        <div className="admin-inventory-table-scroll tv-inventory-table-scroll">
          <CommonTable className="hooks-table-compact">
            <thead><tr>
              <th scope="col">Product</th><th scope="col">Brand</th><th scope="col">Display</th><th scope="col">Size</th><th scope="col">Price (₹)</th><th scope="col">Status</th><th scope="col">Actions</th>
            </tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7"><div className="admin-inventory-empty"><FaSpinner className="tv-inventory-spinner" /> Loading televisions…</div></td></tr>
              ) : paginatedAppliances.length ? paginatedAppliances.map((appliance, index) => {
                const isUpcoming = isUpcomingAppliance(appliance);
                const statusLabel = appliance.published ? "Published" : isUpcoming ? "Upcoming" : "Draft";
                const statusClass = appliance.published ? "is-published" : isUpcoming ? "is-upcoming" : "is-draft";
                return (
                  <tr key={appliance.id || "tv-" + (startIndex + index)}>
                    <td><strong className="hooks-table-product-name">{appliance.name}</strong></td>
                    <td><strong className="hooks-table-brand">{appliance.brand}</strong></td>
                    <td>{appliance.panelType === "N/A" ? appliance.type : appliance.panelType}</td>
                    <td>{appliance.capacity}</td>
                    <td className="hooks-table-price">{appliance.minPrice ? "₹" + Number(appliance.minPrice).toLocaleString("en-IN") : "—"}</td>
                    <td><button type="button" className={"hooks-table-status hooks-table-status-" + statusClass.replace("is-", "")} onClick={() => togglePublish(appliance)} title="Change publication status">{statusLabel}</button></td>
                    <td><div className="hooks-table-actions">
                      <button type="button" onClick={() => {
                        const targetId = appliance.editId || appliance.id || resolveTvId(appliance.raw);
                        if (!targetId) { showToast("Missing ID", "Unable to open edit page: TV id is missing.", "error"); return; }
                        navigate("/products/tvs/" + targetId + "/edit", { state: { appliance: appliance.raw } });
                      }} disabled={!(appliance.editId || appliance.id)} title="Edit television" aria-label={"Edit " + appliance.name}><FaEdit /></button>
                      <button type="button" onClick={() => {
                        const targetId = appliance.editId || appliance.id || resolveTvId(appliance.raw);
                        if (!targetId) { showToast("Missing ID", "Unable to delete: TV id is missing.", "error"); return; }
                        handleDelete(targetId, appliance.name);
                      }} className="hooks-table-action-danger" title="Delete television" aria-label={"Delete " + appliance.name}><FaTrash /></button>
                    </div></td>
                  </tr>
                );
              }) : (
                <tr><td colSpan="7"><div className="admin-inventory-empty"><FaTv /><strong>{hasActiveFilters ? "No televisions match your filters" : "No televisions yet"}</strong><span>{hasActiveFilters ? "Try resetting the filters." : "Add your first television to the catalogue."}</span></div></td></tr>
              )}
            </tbody>
          </CommonTable>
        </div>
        <footer className="admin-inventory-table-footer">
          <span>Showing {filteredAndSortedAppliances.length ? startIndex + 1 : 0}–{Math.min(startIndex + itemsPerPage, filteredAndSortedAppliances.length)} of {filteredAndSortedAppliances.length.toLocaleString()} records</span>
          <div className="admin-inventory-pagination-buttons">
            <button type="button" onClick={() => setCurrentPage((page) => Math.max(page - 1, 1))} disabled={currentPage <= 1} aria-label="Previous page">‹</button>
            {Array.from({ length: Math.min(4, totalPages) }, (_, index) => {
              let page = index + 1;
              if (totalPages > 4 && currentPage > 2) page = Math.min(currentPage - 1 + index, totalPages - 3 + index);
              return <button key={page} type="button" className={currentPage === page ? "is-active" : ""} onClick={() => setCurrentPage(page)}>{page}</button>;
            })}
            {totalPages > 4 ? <span>…</span> : null}
            <button type="button" onClick={() => setCurrentPage((page) => Math.min(page + 1, totalPages))} disabled={currentPage >= totalPages} aria-label="Next page">›</button>
          </div>
        </footer>
      </section>
    </div>
  );
};

export default ViewTVs;
