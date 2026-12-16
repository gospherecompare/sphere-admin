import CommonTable from "./Ui/CommonTable";
import React, { useState, useEffect, useRef } from "react";
import CountUp from "react-countup";
import { useLocation, useNavigate } from "react-router-dom";
import {
  FaLaptop,
  FaPlus,
  FaEdit,
  FaTrash,
  FaEye,
  FaSearch,
  FaFilter,
  FaSort,
  FaMicrochip,
  FaMemory,
  FaHdd,
  FaBatteryFull,
  FaDesktop,
  FaCalendarAlt,
  FaCheckCircle,
  FaExclamationCircle,
  FaSpinner,
  FaDownload,
  FaUpload,
  FaTimes,
  FaEyeSlash,
  FaPlug,
  FaWeightHanging,
} from "react-icons/fa";
import Cookies from "js-cookie";
import { buildUrl } from "../api";
import { useToast } from "./Ui/ToastProvider";
import { requestDeleteApproval } from "../utils/deleteApproval";

const normalizeFilterValue = (value) => String(value || "").trim().toLowerCase();

const resolveImageUrl = (value) => {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";

  return String(
    value.image_url || value.url || value.secure_url || value.src || "",
  ).trim();
};

const ViewLaptops = () => {
  const appToast = useToast();
  const [laptops, setLaptops] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [brandFilter, setBrandFilter] = useState("all");
  const [processorFilter, setProcessorFilter] = useState("all");
  const [ramFilter, setRamFilter] = useState("all");
  const [storageFilter, setStorageFilter] = useState("all");
  const [osFilter, setOsFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [toasts, setToasts] = useState([]);
  const location = useLocation();
  const navigate = useNavigate();
  const itemsPerPage = 10;

  useEffect(() => {
    const seededSearch = location.state?.searchTerm;
    if (typeof seededSearch === "string" && seededSearch.trim()) {
      setSearchTerm(seededSearch.trim());
    }
  }, [location.key, location.state]);

  // Fetch laptops from API
  useEffect(() => {
    const fetchLaptops = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = Cookies.get("authToken");
        const res = await fetch(buildUrl("/api/laptop"), {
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
        else if (data && Array.isArray(data.laptops)) rows = data.laptops;
        else if (data && Array.isArray(data.data)) rows = data.data;
        else rows = data.laptops || [];

        // Process laptops data
        const processedLaptops = rows.map((laptop) => {
          // Get CPU details
          const cpuBrand = laptop.cpu?.brand || "N/A";
          const cpuModel = laptop.cpu?.model || "";
          const cpuDisplay = cpuModel ? `${cpuBrand} ${cpuModel}` : cpuBrand;

          // Get display details
          const displaySize = laptop.display?.size || "N/A";
          const displayResolution = laptop.display?.resolution || "";
          const displayRefresh = laptop.display?.refresh_rate || "";
          const displayType = laptop.display?.type || "";

          let displayInfo = displaySize;
          if (displayType) displayInfo += ` ${displayType}`;
          if (displayResolution) displayInfo += `, ${displayResolution}`;
          if (displayRefresh) displayInfo += ` (${displayRefresh})`;

          // Get memory details
          const memoryType = laptop.memory?.type || "";
          const memorySize = laptop.memory?.size || "";
          const memoryInfo = memorySize
            ? `${memorySize}${memoryType ? ` ${memoryType}` : ""}`
            : "N/A";

          // Get storage details
          const storageType = laptop.storage?.type || "";
          const storageSize =
            laptop.storage?.size || laptop.storage?.capacity || "";
          const storageInfo = storageSize
            ? `${storageSize}${storageType ? ` ${storageType}` : ""}`
            : "N/A";

          // Get battery details
          const batteryCapacity = laptop.battery?.capacity || "";
          const batteryInfo = batteryCapacity || "N/A";

          // Get OS
          const os = laptop.software?.os || "N/A";

          // Get features
          const features = Array.isArray(laptop.features)
            ? laptop.features.slice(0, 3) // Show only first 3 features
            : [];

          // Get weight
          const weight = laptop.physical?.weight || "N/A";

          const rawImages = Array.isArray(laptop.images)
            ? laptop.images
            : Array.isArray(laptop.images_json)
              ? laptop.images_json
              : [];
          const heroImage =
            [
              ...rawImages,
              laptop.image_url,
              laptop.image,
              laptop.thumbnail,
            ]
              .map(resolveImageUrl)
              .find(Boolean) || "";

          return {
            id: laptop.product_id || laptop.id || laptop._id || null,
            name: laptop.name || "Unnamed Laptop",
            brand: laptop.brand_name || laptop.brand || "Unknown",
            cpu: cpuDisplay,
            display: displayInfo,
            memory: memoryInfo,
            storage: storageInfo,
            battery: batteryInfo,
            os: os,
            weight: weight,
            features: features,
            wifi: laptop.connectivity?.wifi || "N/A",
            bluetooth: laptop.connectivity?.bluetooth || "N/A",
            published: laptop.is_published || laptop.published || false,
            launch_date: laptop.created_at || laptop.launch_date,
            warranty_years: laptop.warranty?.years || "N/A",
            heroImage,
            raw: laptop,
          };
        });

        setLaptops(processedLaptops);
        showToast("Success", "Laptops loaded successfully", "success");
      } catch (err) {
        console.error("Failed to fetch laptops:", err);
        setError(err.message || "Failed to load laptops");
        showToast("Error", "Failed to load laptops", "error");
      } finally {
        setLoading(false);
      }
    };

    fetchLaptops();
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

  // Filter and sort laptops
  const filteredAndSortedLaptops = laptops
    .filter((laptop) => {
      if (statusFilter === "all") return true;
      if (statusFilter === "published") return laptop.published;
      if (statusFilter === "unpublished") return !laptop.published;
      return true;
    })
    .filter(
      (laptop) =>
        brandFilter === "all" ||
        normalizeFilterValue(laptop.brand) === brandFilter,
    )
    .filter(
      (laptop) =>
        processorFilter === "all" ||
        normalizeFilterValue(laptop.cpu) === processorFilter,
    )
    .filter(
      (laptop) =>
        ramFilter === "all" ||
        normalizeFilterValue(laptop.memory) === ramFilter,
    )
    .filter(
      (laptop) =>
        storageFilter === "all" ||
        normalizeFilterValue(laptop.storage) === storageFilter,
    )
    .filter(
      (laptop) =>
        osFilter === "all" || normalizeFilterValue(laptop.os) === osFilter,
    )
    .filter(
      (laptop) =>
        laptop.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        laptop.brand.toLowerCase().includes(searchTerm.toLowerCase()) ||
        laptop.cpu.toLowerCase().includes(searchTerm.toLowerCase()) ||
        laptop.memory.toLowerCase().includes(searchTerm.toLowerCase()) ||
        laptop.storage.toLowerCase().includes(searchTerm.toLowerCase()) ||
        laptop.os.toLowerCase().includes(searchTerm.toLowerCase()),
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
      if (sortBy === "cpu") {
        return a.cpu.localeCompare(b.cpu);
      }
      return 0;
    });

  const brandOptions = [...new Set(laptops.map((laptop) => laptop.brand))]
    .filter((value) => value && value !== "Unknown")
    .sort((first, second) => first.localeCompare(second));
  const processorOptions = [...new Set(laptops.map((laptop) => laptop.cpu))]
    .filter((value) => value && value !== "N/A")
    .sort((first, second) => first.localeCompare(second));
  const ramOptions = [...new Set(laptops.map((laptop) => laptop.memory))]
    .filter((value) => value && value !== "N/A")
    .sort((first, second) =>
      first.localeCompare(second, undefined, { numeric: true }),
    );
  const storageOptions = [...new Set(laptops.map((laptop) => laptop.storage))]
    .filter((value) => value && value !== "N/A")
    .sort((first, second) =>
      first.localeCompare(second, undefined, { numeric: true }),
    );
  const osOptions = [...new Set(laptops.map((laptop) => laptop.os))]
    .filter((value) => value && value !== "N/A")
    .sort((first, second) => first.localeCompare(second));
  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    statusFilter !== "all" ||
    brandFilter !== "all" ||
    processorFilter !== "all" ||
    ramFilter !== "all" ||
    storageFilter !== "all" ||
    osFilter !== "all";

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
    setBrandFilter("all");
    setProcessorFilter("all");
    setRamFilter("all");
    setStorageFilter("all");
    setOsFilter("all");
    setSortBy("newest");
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchTerm,
    statusFilter,
    brandFilter,
    processorFilter,
    ramFilter,
    storageFilter,
    osFilter,
    sortBy,
  ]);

  // Pagination
  const totalPages = Math.ceil(filteredAndSortedLaptops.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedLaptops = filteredAndSortedLaptops.slice(
    startIndex,
    startIndex + itemsPerPage,
  );

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".action-dropdown") && activeDropdown) {
        setActiveDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [activeDropdown]);

  // Handle delete
  const handleDelete = async (id, name) => {
    const deleteApproval = requestDeleteApproval({
      itemName: name,
      itemLabel: "laptop",
    });
    if (!deleteApproval) return;
    if (deleteApproval.error) {
      showToast("Delete Blocked", deleteApproval.error, "error");
      return;
    }

    try {
      const token = Cookies.get("authToken");
      const res = await fetch(buildUrl(`/api/laptop/${id}`), {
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

      const data = await res.json().catch(() => ({}));
      setLaptops((prev) => prev.filter((laptop) => laptop.id !== id));
      showToast(
        "Success",
        data.message || `"${name}" deleted successfully`,
        "success",
      );
    } catch (err) {
      console.error("Delete error:", err);
      showToast(
        "Error",
        err?.message || `Failed to delete "${name}"`,
        "error",
      );
    }
  };

  // Toggle publish status
  const togglePublish = async (laptop) => {
    try {
      const token = Cookies.get("authToken");
      const newPublished = !laptop.published;

      const resolvedId =
        laptop.id || laptop.raw?.product_id || laptop.raw?.id || null;

      if (!resolvedId) {
        console.error("togglePublish: missing id for laptop", laptop);
        appToast.error("Missing laptop id, cannot update", "Publish failed");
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

      setLaptops((prev) =>
        prev.map((l) =>
          (l.id || l.raw?.product_id) === resolvedId
            ? { ...l, published: updatedPublished }
            : l,
        ),
      );

      appToast.success(
        `"${laptop.name}" ${updatedPublished ? "published" : "unpublished"}`,
        updatedPublished ? "Laptop published" : "Laptop unpublished",
      );
    } catch (err) {
      console.error("Publish toggle error:", err);
      appToast.error(
        err?.message || "Failed to update status",
        "Laptop status update failed",
      );
    }
  };

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch (error) {
      return "Invalid date";
    }
  };

  // Export function
  const handleExport = async (publishedOnly = false) => {
    try {
      const token = Cookies.get("authToken");
      const res = await fetch(buildUrl("/api/laptops/export"), {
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
      a.download = `laptops-export-${
        new Date().toISOString().split("T")[0]
      }.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      showToast(
        "Export Successful",
        `${exportData.length} laptops exported`,
        "success",
      );
    } catch (error) {
      console.error("Export error:", error);
      showToast("Export Failed", "Failed to export laptops", "error");
    }
  };

  // Import function
  const handleImport = async (file) => {
    if (!file) return;

    try {
      const token = Cookies.get("authToken");
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(buildUrl("/api/import/laptops"), {
        method: "POST",
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.message || "Import failed");
      }

      const { summary, rows } = data;

      showToast(
        "Import Finished",
        `Inserted: ${summary.inserted}, Skipped: ${summary.skipped}, Failed: ${summary.failed}`,
        summary.failed > 0 ? "warning" : "success",
      );

      // Show row-level errors
      rows
        .filter((r) => r.status === "FAILED")
        .slice(0, 5)
        .forEach((r) => {
          showToast(`Row ${r.row} Failed`, r.error || "Unknown error", "error");
        });

      // Refresh list
      setTimeout(() => {
        window.location.reload();
        // or refetchLaptops();
      }, 1200);
    } catch (err) {
      console.error("Import error:", err);
      showToast("Import Failed", err.message, "error");
    }
  };
  // Stats
  const totalLaptops = laptops.length;
  const publishedLaptops = laptops.filter((l) => l.published).length;
  const unpublishedLaptops = laptops.filter((l) => !l.published).length;

  return (
    <div >
      {/* Toast Container */}
      <div >
        {toasts.map((toast) => (
          <div
            key={toast.id}

          >
            {toast.type === "success" && (
              <FaCheckCircle  />
            )}
            {toast.type === "error" && (
              <FaExclamationCircle  />
            )}
            <div >
              <p >{toast.title}</p>
              <p >{toast.message}</p>
            </div>
            <button
              onClick={() => removeToast(toast.id)}

            >
              <FaTimes  />
            </button>
          </div>
        ))}
      </div>

      {/* Header */}
      <div >
        <div >
          <div>
            <h1 >
              Laptop Management
            </h1>
            <p >
              Manage your laptop inventory and specifications
            </p>
          </div>

          <div >
            <button
              onClick={() => navigate("/create-laptop")}

            >
              <FaPlus  />
              <span>Add Laptop</span>
            </button>
          </div>
        </div>

        {/* Stats Cards */}
        <div >
          <div >
            <div >
              <div>
                <p >Total Laptops</p>
                <p >
                  <CountUp end={totalLaptops} duration={1.0} />
                </p>
              </div>
              <div >
                <FaLaptop  />
              </div>
            </div>
          </div>

          <div >
            <div >
              <div>
                <p >Published</p>
                <p >
                  <CountUp end={publishedLaptops} duration={1.0} />
                </p>
              </div>
              <div >
                <FaEye  />
              </div>
            </div>
          </div>

          <div >
            <div >
              <div>
                <p >Drafts</p>
                <p >
                  <CountUp end={unpublishedLaptops} duration={1.0} />
                </p>
              </div>
              <div >
                <FaEyeSlash  />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div >
          <FaExclamationCircle  />
          <span >{error}</span>
        </div>
      )}

      <div >
        <div >
          <div >
            <div >
              <h2 >Laptops List</h2>
              <span >
                {filteredAndSortedLaptops.length}
              </span>
            </div>

            <div >
              {/* Search */}
              <div >
                <div >
                  <FaSearch  />
                </div>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by laptop, brand, processor..."

                />
              </div>

              {/* Filter & Sort */}
              <div >
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}

                >
                  <option value="all">All Status</option>
                  <option value="published">Published</option>
                  <option value="unpublished">Drafts</option>
                </select>

                <select
                  value={brandFilter}
                  onChange={(e) => setBrandFilter(e.target.value)}

                >
                  <option value="all">All Brands</option>
                  {brandOptions.map((brand) => (
                    <option key={brand} value={normalizeFilterValue(brand)}>
                      {brand}
                    </option>
                  ))}
                </select>

                <select
                  value={processorFilter}
                  onChange={(e) => setProcessorFilter(e.target.value)}

                >
                  <option value="all">All Processors</option>
                  {processorOptions.map((processor) => (
                    <option
                      key={processor}
                      value={normalizeFilterValue(processor)}
                    >
                      {processor}
                    </option>
                  ))}
                </select>

                <select
                  value={ramFilter}
                  onChange={(e) => setRamFilter(e.target.value)}

                >
                  <option value="all">All RAM</option>
                  {ramOptions.map((ram) => (
                    <option key={ram} value={normalizeFilterValue(ram)}>
                      {ram}
                    </option>
                  ))}
                </select>

                <select
                  value={storageFilter}
                  onChange={(e) => setStorageFilter(e.target.value)}

                >
                  <option value="all">All Storage</option>
                  {storageOptions.map((storage) => (
                    <option key={storage} value={normalizeFilterValue(storage)}>
                      {storage}
                    </option>
                  ))}
                </select>

                <select
                  value={osFilter}
                  onChange={(e) => setOsFilter(e.target.value)}

                >
                  <option value="all">All Operating Systems</option>
                  {osOptions.map((os) => (
                    <option key={os} value={normalizeFilterValue(os)}>
                      {os}
                    </option>
                  ))}
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}

                >
                  <option value="newest">Newest</option>
                  <option value="oldest">Oldest</option>
                  <option value="name">Name A-Z</option>
                  <option value="brand">Brand</option>
                  <option value="cpu">CPU</option>
                </select>

                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={clearFilters}

                  >
                    <FaTimes  />
                    Clear
                  </button>
                ) : null}
              </div>

              {/* Export/Import */}
              <div >
                <button
                  onClick={() => handleExport()}

                >
                  <FaDownload  />
                  <span>Export</span>
                </button>

                <div >
                  <input
                    type="file"
                    accept=".json,.csv,.xlsx,.xls"
                    onChange={(e) => handleImport(e.target.files[0])}

                    id="import-file"
                  />
                  <button >
                    <FaUpload  />
                    <span>Import</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Table */}
        <div >
          <CommonTable >
            <thead>
              <tr>
                <th
                  scope="col"

                >
                  Laptop
                </th>
                <th
                  scope="col"

                >
                  Specifications
                </th>
                <th
                  scope="col"

                >
                  Hardware
                </th>
                <th
                  scope="col"

                >
                  Status
                </th>
                <th
                  scope="col"

                >
                  Launch Date
                </th>
                <th
                  scope="col"

                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6">
                    <div >
                      <FaSpinner  />
                    </div>
                  </td>
                </tr>
              ) : paginatedLaptops.length > 0 ? (
                paginatedLaptops.map((laptop, idx) => (
                  <tr
                    key={laptop.id || `laptop-${startIndex + idx}`}

                  >
                    {/* Laptop Info */}
                    <td>
                      <div >
                        <div >
                          <div >
                            {laptop.heroImage ? (
                              <img
                                src={laptop.heroImage}
                                alt={laptop.name}

                                onError={(event) => {
                                  event.currentTarget.style.display = "none";
                                  event.currentTarget.nextElementSibling?.classList.remove(
                                    "hidden",
                                  );
                                }}
                              />
                            ) : null}
                            <FaLaptop

                            />
                          </div>
                        </div>
                        <div >
                          <div >
                            {laptop.name}
                          </div>
                          <div >
                            <span >
                              {laptop.brand}
                            </span>
                            <span >
                              <FaDesktop  />
                              {laptop.os}
                            </span>
                          </div>
                          <div >
                            <span >
                              <FaWeightHanging  />
                              {laptop.weight}
                            </span>
                            {laptop.warranty_years !== "N/A" && (
                              <span >
                                {laptop.warranty_years} yr warranty
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Specifications */}
                    <td>
                      <div >
                        <div >
                          <FaMicrochip  />
                          <span

                            title={laptop.cpu}
                          >
                            {laptop.cpu}
                          </span>
                        </div>
                        <div >
                          <FaDesktop  />
                          <span

                            title={laptop.display}
                          >
                            {laptop.display}
                          </span>
                        </div>
                        <div >
                          <FaPlug  />
                          <span >
                            WiFi: {laptop.wifi}, BT: {laptop.bluetooth}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Hardware */}
                    <td>
                      <div >
                        <div >
                          <FaMemory  />
                          <span >{laptop.memory}</span>
                        </div>
                        <div >
                          <FaHdd  />
                          <span >
                            {laptop.storage}
                          </span>
                        </div>
                        <div >
                          <FaBatteryFull  />
                          <span >
                            {laptop.battery}
                          </span>
                        </div>
                      </div>
                      {laptop.features.length > 0 && (
                        <div >
                          {laptop.features.map((feature, idx) => (
                            <span
                              key={idx}

                            >
                              {feature}
                            </span>
                          ))}
                          {laptop.features.length > 3 && (
                            <span >
                              +{laptop.features.length - 3} more
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Status */}
                    <td>
                      <button
                        onClick={() => togglePublish(laptop)}

                      >
                        {laptop.published ? (
                          <>
                            <FaEye  />
                            Published
                          </>
                        ) : (
                          <>
                            <FaEyeSlash  />
                            Draft
                          </>
                        )}
                      </button>
                    </td>

                    {/* Launch Date */}
                    <td>
                      <div >
                        <FaCalendarAlt  />
                        {formatDate(laptop.launch_date)}
                      </div>
                    </td>

                    {/* Actions */}
                    <td>
                      <div >
                        <button
                          onClick={() =>
                            navigate(`/products/laptops/${laptop.id}/edit`, {
                              state: { laptop: laptop.raw },
                            })
                          }

                          title="Edit laptop"
                        >
                          <FaEdit />
                        </button>
                        <button
                          onClick={() =>
                            navigate(`/products/laptops/${laptop.id}/view`, {
                              state: { laptop: laptop.raw },
                            })
                          }

                          title="View details"
                        >
                          <FaEye />
                        </button>
                        <button
                          onClick={() => handleDelete(laptop.id, laptop.name)}

                          title="Delete laptop"
                        >
                          <FaTrash />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6">
                    <div >
                      <FaLaptop  />
                      <p >
                        {hasActiveFilters ? "No laptops found" : "No laptops yet"}
                      </p>
                      <p >
                        {hasActiveFilters
                          ? "Try adjusting your filters"
                          : "Add your first laptop using the form"}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </CommonTable>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div >
            <div >
              <div >
                Showing <span >{startIndex + 1}</span> to{" "}
                <span >
                  {Math.min(
                    startIndex + itemsPerPage,
                    filteredAndSortedLaptops.length,
                  )}
                </span>{" "}
                of{" "}
                <span >
                  {filteredAndSortedLaptops.length}
                </span>{" "}
                laptops
              </div>
              <div >
                <button
                  onClick={() =>
                    setCurrentPage((prev) => Math.max(prev - 1, 1))
                  }
                  disabled={currentPage === 1}

                >
                  Previous
                </button>
                <div >
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (currentPage <= 3) {
                      pageNum = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = currentPage - 2 + i;
                    }

                    return (
                      <button
                        key={pageNum}
                        onClick={() => setCurrentPage(pageNum)}

                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>
                <button
                  onClick={() =>
                    setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                  }
                  disabled={currentPage === totalPages}

                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Help Text */}
      <div >
        <p >
          <strong>Note:</strong> Click on status buttons to toggle between
          Published and Draft states. Click on action buttons (Edit, View,
          Delete) to manage individual laptops.
        </p>
      </div>
    </div>
  );
};

export default ViewLaptops;




