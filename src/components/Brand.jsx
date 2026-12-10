import CommonTable from "./Ui/CommonTable";
import React, { useEffect, useMemo, useState } from "react";
import Cookies from "js-cookie";
import CountUp from "react-countup";
import { useLocation, useNavigate } from "react-router-dom";
import {
  FaCheckCircle,
  FaChevronLeft,
  FaChevronRight,
  FaDownload,
  FaEdit,
  FaExclamationCircle,
  FaEye,
  FaFilter,
  FaImage,
  FaPlus,
  FaSave,
  FaSearch,
  FaSpinner,
  FaStore,
  FaTrash,
  FaUpload,
} from "react-icons/fa";
import AdminWorkspaceTabs from "./Ui/AdminWorkspaceTabs";
import { buildUrl } from "../api";
import { uploadToCloudinary } from "../config/cloudinary";
import { requestDeleteApproval } from "../utils/deleteApproval";
import { getProductEditRoute } from "../utils/searchNavigation";
import {
  EditorStatusChip,
  editorGhostButtonClassName,
  editorPrimaryButtonClassName,
} from "./MobileEditorUi";
import { useToast } from "./Ui/ToastProvider";

const DEFAULT_FORM_DATA = {
  name: "",
  slug: "",
  marketingName: "",
  logo: "",
  banner: "",
  website: "",
  originCountry: "",
  foundedYear: "",
  description: "",
  status: "active",
  featured: false,
  sortOrder: "0",
  metaTitle: "",
  metaDescription: "",
};

const BASE_CATEGORY_OPTIONS = [
  "Electronics",
  "Laptops",
  "Networking",
  "Smartphones",
  "Home Appliances",
];

const BRAND_EDITOR_STORAGE_KEY = "client_1_brand_editor_extras_v1";
const BRAND_PUBLIC_BASE_URL = "https://www.hooks.in/brands";
const ORIGIN_COUNTRY_OPTIONS = [
  "United States",
  "China",
  "South Korea",
  "Japan",
  "India",
  "Finland",
  "Taiwan",
  "Germany",
  "United Kingdom",
  "Canada",
  "Sweden",
  "Vietnam",
];

const PAGE_SIZE = 5;
const BRAND_PRODUCT_PAGE_SIZE = 10;

const PAGE_CLASS =
  "mx-auto w-full max-w-[1720px] space-y-4 bg-[radial-gradient(circle_at_top,rgba(76,53,242,0.035),transparent_28%),linear-gradient(180deg,#ffffff_0%,#fcfdff_100%)] px-2 py-3 sm:px-3 md:px-4";

const CARD_CLASS =
  "overflow-hidden rounded-md border border-slate-200 bg-white shadow-none";

const SECTION_HEADER_CLASS =
  "border-b border-slate-200 bg-white px-3 py-4 sm:px-4";

const FIELD_CLASS =
  "h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#345CFF] focus:bg-white focus:ring-0";

const TEXTAREA_CLASS =
  "w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#345CFF] focus:bg-white focus:ring-0";

const GHOST_BUTTON_CLASS = `${editorGhostButtonClassName} rounded-md border-slate-200 bg-white shadow-none`;

const PRIMARY_BUTTON_CLASS = `${editorPrimaryButtonClassName} rounded-md border-[#4C35F2] bg-[#4C35F2] shadow-none`;

const TABLE_ICON_BUTTON_CLASS =
  "flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 shadow-none transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700";

const TABLE_DANGER_BUTTON_CLASS =
  "flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 shadow-none transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700";

const ORDER_BADGE_CLASS =
  "flex h-9 w-12 items-center justify-center rounded-md border border-slate-200 bg-white text-sm font-semibold text-slate-700 shadow-none";

const STAT_ICON_CLASSES = {
  violet: "bg-violet-50 text-violet-600",
  emerald: "bg-emerald-50 text-emerald-600",
  blue: "bg-blue-50 text-blue-600",
  amber: "bg-amber-50 text-amber-600",
  rose: "bg-rose-50 text-rose-600",
};

const slugifyValue = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const buildBrandMetaTitle = (name) =>
  String(name || "").trim() ? `${String(name || "").trim()} | hooks` : "";

const readStoredBrandExtras = () => {
  if (typeof window === "undefined") return {};

  try {
    const raw = window.localStorage.getItem(BRAND_EDITOR_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (error) {
    return {};
  }
};

const writeStoredBrandExtras = (value) => {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(
      BRAND_EDITOR_STORAGE_KEY,
      JSON.stringify(value || {}),
    );
  } catch (error) {
    console.error("Failed to persist brand editor extras:", error);
  }
};

const persistBrandExtras = (brandId, formData) => {
  if (!brandId) return;

  const next = readStoredBrandExtras();
  next[String(brandId)] = {
    slug: formData.slug.trim() || slugifyValue(formData.name),
    marketing_name: formData.marketingName.trim(),
    banner: formData.banner || "",
    founded_year: formData.foundedYear || "",
    featured: Boolean(formData.featured),
    sort_order: String(formData.sortOrder || "0"),
    meta_title: formData.metaTitle.trim(),
    meta_description: formData.metaDescription.trim(),
    origin_country: formData.originCountry || "",
  };
  writeStoredBrandExtras(next);
};

const removeStoredBrandExtras = (brandId) => {
  if (!brandId) return;

  const next = readStoredBrandExtras();
  delete next[String(brandId)];
  writeStoredBrandExtras(next);
};

const normalizeAssetUrl = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
  if (raw.startsWith("//")) return `https:${raw}`;
  if (raw.startsWith("/")) return buildUrl(raw);
  if (/^(uploads|assets|images)\//i.test(raw)) {
    return buildUrl(`/${raw.replace(/^\/+/, "")}`);
  }
  return raw;
};

const buildWebsiteHref = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  return `https://${raw}`;
};

const formatWebsiteLabel = (value) => {
  const href = buildWebsiteHref(value);
  if (!href) return "Not set";

  try {
    return new URL(href).hostname.replace(/^www\./i, "");
  } catch (error) {
    return String(value || "").trim() || "Not set";
  }
};

const formatDate = (value) => {
  if (!value) return "Not set";

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Not set";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatBrandUpdatedDate = (value) => {
  if (!value) return "Not set";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Not set";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

const PRODUCT_TYPE_LABELS = {
  smartphone: "Smartphones",
  laptop: "Laptops",
  tv: "TVs",
  networking: "Networking",
  accessories: "Accessories",
};

const formatProductTypeLabel = (value) => {
  const normalized = String(value || "").trim().toLowerCase();
  if (!normalized) return "Unknown";
  if (PRODUCT_TYPE_LABELS[normalized]) return PRODUCT_TYPE_LABELS[normalized];
  return normalized
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((chunk) => chunk.charAt(0).toUpperCase() + chunk.slice(1))
    .join(" ");
};

const resolveBrandLogo = (brand) =>
  normalizeAssetUrl(
    brand?.logo ||
      brand?.logo_url ||
      brand?.logoUrl ||
      brand?.image ||
      brand?.brand_logo ||
      brand?.brandLogo ||
      "",
  );

function StatCard({ label, value, helper, icon: Icon, tone = "violet" }) {
  return (
    <div >
      <div >
        <div>
          <p >{label}</p>
          <p >
            {typeof value === "number" ? (
              <CountUp end={value} duration={0.8} />
            ) : (
              value
            )}
          </p>
          <p >{helper}</p>
        </div>
        <div

        >
          <Icon  />
        </div>
      </div>
    </div>
  );
}

function BrandOverviewRing({ activeCount, inactiveCount, total }) {
  const activePercent = total ? (activeCount / total) * 100 : 0;
  const activeDegrees = (activePercent / 100) * 360;

  return (
    <div >
      <div


      >
        <div >
          <span >{total}</span>
          <span >Brands</span>
        </div>
      </div>

      <div >
        <div >
          <div >
            <span  />
            <span >Active</span>
          </div>
          <span >
            {activeCount} (
            {total ? ((activeCount / total) * 100).toFixed(1) : "0.0"}%)
          </span>
        </div>
        <div >
          <div >
            <span  />
            <span >Inactive</span>
          </div>
          <span >
            {inactiveCount} (
            {total ? ((inactiveCount / total) * 100).toFixed(1) : "0.0"}%)
          </span>
        </div>
      </div>
    </div>
  );
}

const Brand = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const [formData, setFormData] = useState(DEFAULT_FORM_DATA);
  const [brands, setBrands] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [showEditor, setShowEditor] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusUpdatingId, setStatusUpdatingId] = useState(null);
  const [brandNameFilter, setBrandNameFilter] = useState("all");
  const [activeFilter, setActiveFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortBy, setSortBy] = useState("name");
  const [currentPage, setCurrentPage] = useState(1);
  const [assignedProducts, setAssignedProducts] = useState([]);
  const [assignedProductsLoading, setAssignedProductsLoading] = useState(false);
  const [assignedProductsError, setAssignedProductsError] = useState("");
  const [assignedProductsSearch, setAssignedProductsSearch] = useState("");
  const [assignedProductsTypeFilter, setAssignedProductsTypeFilter] =
    useState("all");
  const [assignedProductsStatusFilter, setAssignedProductsStatusFilter] =
    useState("all");
  const [assignedProductsPage, setAssignedProductsPage] = useState(1);
  const [selectedAssignedProductIds, setSelectedAssignedProductIds] = useState(
    [],
  );

  useEffect(() => {
    const seededSearch = location.state?.searchTerm;
    if (typeof seededSearch === "string" && seededSearch.trim()) {
      setSearchTerm(seededSearch.trim());
    }
  }, [location.key, location.state]);

  const fetchBrands = async () => {
    setIsLoading(true);

    try {
      const token = Cookies.get("authToken");
      const response = await fetch(buildUrl("/api/brand"), {
        headers: token
          ? {
              Authorization: `Bearer ${token}`,
            }
          : {},
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      const brandsArray = data.brands || data || [];
      const storedExtras = readStoredBrandExtras();

      const normalizedBrands = brandsArray.map((brand) => {
        const stored = storedExtras[String(brand.id)] || {};
        const normalizedName = brand.name || "";

        return {
          id: brand.id,
          name: normalizedName,
          slug: stored.slug || slugifyValue(normalizedName),
          marketingName: stored.marketing_name || normalizedName,
          logo: resolveBrandLogo(brand),
          banner: stored.banner || "",
          website: brand.website || "",
          description: brand.description || "",
          category: brand.category || "",
          originCountry: brand.category || stored.origin_country || "",
          foundedYear: stored.founded_year || "",
          status: String(brand.status || "active").toLowerCase(),
          featured: Boolean(stored.featured),
          sortOrder: String(stored.sort_order || "0"),
          metaTitle: stored.meta_title || buildBrandMetaTitle(normalizedName),
          metaDescription: stored.meta_description || brand.description || "",
          product_count:
            Number(
              brand.product_count ??
                brand.products_count ??
                brand.total_products ??
                brand.published_products ??
                0,
            ) || 0,
          published_products:
            Number(brand.published_products ?? brand.product_count ?? 0) || 0,
          created_at:
            brand.created_at || brand.createdAt || new Date().toISOString(),
          updated_at:
            brand.updated_at || brand.updatedAt || brand.created_at || brand.createdAt || "",
        };
      });

      setBrands(normalizedBrands);
    } catch (fetchError) {
      console.error("Fetch brands error:", fetchError);
      toast.error(
        `Failed to load brands: ${fetchError.message}`,
        "Action failed",
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBrands();
  }, []);

  const fetchAssignedProducts = async (brandId) => {
    if (!brandId) {
      setAssignedProducts([]);
      setAssignedProductsError("");
      return;
    }

    setAssignedProductsLoading(true);
    setAssignedProductsError("");

    try {
      const token = Cookies.get("authToken");
      const response = await fetch(buildUrl(`/api/brands/${brandId}/products`), {
        headers: token
          ? {
              Authorization: `Bearer ${token}`,
            }
          : {},
      });

      const responseText = await response.text();
      let data = {};

      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch (parseError) {
        console.error("Failed to parse brand products response:", parseError);
      }

      if (!response.ok) {
        throw new Error(
          data.message || data.error || `HTTP ${response.status}`,
        );
      }

      const rows = Array.isArray(data?.products) ? data.products : [];
      const normalizedRows = rows.map((product) => {
        const releaseYear = Number(product?.release_year);
        const normalizedType = String(product?.product_type || "")
          .trim()
          .toLowerCase();
        return {
          id: Number(product?.product_id ?? product?.id) || null,
          name: String(product?.product_name || product?.name || "").trim() ||
            "Untitled product",
          productType: normalizedType,
          productTypeLabel: formatProductTypeLabel(normalizedType),
          category:
            String(product?.category || "").trim() ||
            formatProductTypeLabel(normalizedType),
          model: String(product?.model || "").trim() || "Not set",
          releaseYear: Number.isFinite(releaseYear)
            ? String(Math.trunc(releaseYear))
            : "",
          isPublished: Boolean(product?.is_published),
          createdAt: product?.product_created_at || null,
          imageUrl: normalizeAssetUrl(product?.image_url || ""),
          raw: product,
        };
      });

      setAssignedProducts(normalizedRows);
    } catch (fetchError) {
      console.error("Fetch brand products error:", fetchError);
      setAssignedProducts([]);
      setAssignedProductsError(
        `Failed to load assigned products: ${fetchError.message}`,
      );
    } finally {
      setAssignedProductsLoading(false);
    }
  };

  const resetFormValues = () => {
    setFormData(DEFAULT_FORM_DATA);
    setIsEditing(false);
    setEditingId(null);
    setAssignedProducts([]);
    setAssignedProductsLoading(false);
    setAssignedProductsError("");
    setAssignedProductsSearch("");
    setAssignedProductsTypeFilter("all");
    setAssignedProductsStatusFilter("all");
    setAssignedProductsPage(1);
    setSelectedAssignedProductIds([]);
  };

  const closeEditor = () => {
    resetFormValues();
    setShowEditor(false);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => {
      const next = {
        ...prev,
        [name]: value,
      };

      if (name === "name") {
        const previousAutoSlug = prev.slug || slugifyValue(prev.name);
        const previousAutoTitle =
          prev.metaTitle || buildBrandMetaTitle(prev.name);
        const previousAutoMarketing = prev.marketingName || prev.name;

        if (!prev.slug || prev.slug === previousAutoSlug) {
          next.slug = slugifyValue(value);
        }

        if (!prev.metaTitle || prev.metaTitle === previousAutoTitle) {
          next.metaTitle = buildBrandMetaTitle(value);
        }

        if (
          !prev.marketingName ||
          prev.marketingName === previousAutoMarketing
        ) {
          next.marketingName = value;
        }
      }

      if (
        name === "description" &&
        (!prev.metaDescription || prev.metaDescription === prev.description)
      ) {
        next.metaDescription = value;
      }

      return next;
    });
  };

  const handleLogoUpload = async (file) => {
    if (!file) return;

    setIsUploading(true);

    try {
      const data = await uploadToCloudinary(file, "brands");
      if (!data?.secure_url) {
        throw new Error("No secure_url in upload response");
      }

      setFormData((prev) => ({
        ...prev,
        logo: data.secure_url,
      }));
      toast.success("Logo uploaded successfully.", "Uploaded");
    } catch (uploadError) {
      console.error("Logo upload error:", uploadError);
      toast.error(
        `Error uploading logo: ${uploadError.message}`,
        "Upload failed",
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleBannerUpload = async (file) => {
    if (!file) return;

    setIsUploading(true);

    try {
      const data = await uploadToCloudinary(file, "banners");
      if (!data?.secure_url) {
        throw new Error("No secure_url in upload response");
      }

      setFormData((prev) => ({
        ...prev,
        banner: data.secure_url,
      }));
      toast.success("Brand banner uploaded successfully.", "Uploaded");
    } catch (uploadError) {
      console.error("Banner upload error:", uploadError);
      toast.error(
        `Error uploading banner: ${uploadError.message}`,
        "Upload failed",
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsLoading(true);

    if (!formData.name.trim()) {
      toast.warning("Brand name is required.", "Missing information");
      setIsLoading(false);
      return;
    }

    if (!formData.logo) {
      toast.warning("Brand logo is required.", "Missing information");
      setIsLoading(false);
      return;
    }

    try {
      const token = Cookies.get("authToken");
      const method = isEditing ? "PUT" : "POST";
      const endpoint = isEditing
        ? buildUrl(`/api/brands/${editingId}`)
        : buildUrl("/api/brands");

      const payload = {
        name: formData.name.trim(),
        logo: formData.logo,
        website: formData.website.trim(),
        description: formData.description.trim(),
        category: formData.originCountry,
        status: formData.status,
      };

      const response = await fetch(endpoint, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });

      const responseText = await response.text();
      let data = {};

      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch (parseError) {
        console.error("Failed to parse brand response:", parseError);
      }

      if (!response.ok) {
        throw new Error(
          data.message ||
            data.error ||
            `Failed to ${isEditing ? "update" : "create"} brand.`,
        );
      }

      persistBrandExtras(data?.data?.id || editingId, formData);
      await fetchBrands();
      resetFormValues();
      setShowEditor(false);
      toast.success(
        `Brand ${formData.name.trim()} ${
          isEditing ? "updated" : "created"
        } successfully.`,
        "Saved",
      );
    } catch (submitError) {
      console.error("Brand operation error:", submitError);
      toast.error(
        `Error ${isEditing ? "updating" : "creating"} brand: ${
          submitError.message
        }`,
        "Action failed",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateNew = () => {
    resetFormValues();
    setShowEditor(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleEdit = (brand) => {
    setAssignedProducts([]);
    setAssignedProductsError("");
    setAssignedProductsSearch("");
    setAssignedProductsTypeFilter("all");
    setAssignedProductsStatusFilter("all");
    setAssignedProductsPage(1);
    setSelectedAssignedProductIds([]);
    setFormData({
      name: brand.name || "",
      slug: brand.slug || slugifyValue(brand.name),
      marketingName: brand.marketingName || brand.name || "",
      logo: resolveBrandLogo(brand),
      banner: brand.banner || "",
      website: brand.website || "",
      originCountry: brand.originCountry || brand.category || "",
      foundedYear: brand.foundedYear || "",
      description: brand.description || "",
      status: String(brand.status || "active").toLowerCase(),
      featured: Boolean(brand.featured),
      sortOrder: String(brand.sortOrder || "0"),
      metaTitle: brand.metaTitle || buildBrandMetaTitle(brand.name),
      metaDescription: brand.metaDescription || brand.description || "",
    });
    setIsEditing(true);
    setEditingId(brand.id);
    setShowEditor(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleEditAssignedProduct = (product) => {
    const editPath = getProductEditRoute(product?.productType, product?.id);
    if (!editPath) return;

    navigate(editPath, {
      state: {
        product: product?.raw || null,
        fromBrandEditor: true,
        brandId: editingId || null,
      },
    });
  };

  const toggleAssignedProductSelection = (productId) => {
    if (!productId) return;
    setSelectedAssignedProductIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId],
    );
  };

  useEffect(() => {
    if (!showEditor || !isEditing || !editingId) return;
    fetchAssignedProducts(editingId);
  }, [editingId, isEditing, showEditor]);

  const handleDelete = async (brand) => {
    const deleteApproval = requestDeleteApproval({
      itemName: brand.name,
      itemLabel: "brand",
    });
    if (!deleteApproval) return;
    if (deleteApproval.error) {
      toast.warning(deleteApproval.error, "Check delete approval");
      return;
    }

    try {
      const token = Cookies.get("authToken");
      const response = await fetch(buildUrl(`/api/brands/${brand.id}`), {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(deleteApproval),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Delete failed: ${response.status} - ${errorText}`);
      }

      await fetchBrands();
      removeStoredBrandExtras(brand.id);
      toast.success("Brand deleted successfully.", "Deleted");
    } catch (deleteError) {
      console.error("Delete brand error:", deleteError);
      toast.error(
        `Error deleting brand: ${deleteError.message}`,
        "Action failed",
      );
    }
  };

  const toggleStatus = async (brand) => {
    setStatusUpdatingId(brand.id);
    const newStatus = brand.status === "active" ? "inactive" : "active";

    try {
      const token = Cookies.get("authToken");
      const response = await fetch(buildUrl(`/api/brands/${brand.id}`), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          name: brand.name,
          logo: brand.logo,
          category: brand.originCountry || brand.category || "",
          description: brand.description || "",
          website: brand.website || "",
          status: newStatus,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Status update failed: ${response.status} - ${errorText}`,
        );
      }

      setBrands((prev) =>
        prev.map((item) =>
          item.id === brand.id ? { ...item, status: newStatus } : item,
        ),
      );
      toast.success(
        `Brand ${newStatus === "active" ? "activated" : "deactivated"} successfully.`,
        "Saved",
      );
    } catch (statusError) {
      console.error("Status toggle error:", statusError);
      toast.error(
        `Failed to update status: ${statusError.message}`,
        "Action failed",
      );
    } finally {
      setStatusUpdatingId(null);
    }
  };

  const normalizedBrands = useMemo(
    () =>
      brands.map((brand) => ({
        ...brand,
        slug: brand.slug || slugifyValue(brand.name),
        marketingName: brand.marketingName || brand.name,
        originCountry: brand.originCountry || brand.category || "",
        foundedYear: brand.foundedYear || "",
        featured: Boolean(brand.featured),
        sortOrder: String(brand.sortOrder || "0"),
        metaTitle: brand.metaTitle || buildBrandMetaTitle(brand.name),
        metaDescription: brand.metaDescription || brand.description || "",
        productCount: Number(
          brand.product_count ?? brand.published_products ?? 0,
        ),
        publishedCount: Number(brand.published_products ?? 0),
        updated_at: brand.updated_at || brand.updatedAt || brand.created_at,
        websiteHref: buildWebsiteHref(brand.website),
        websiteLabel: formatWebsiteLabel(brand.website),
      })),
    [brands],
  );

  const brandNameOptions = useMemo(
    () =>
      Array.from(new Set(normalizedBrands.map((brand) => brand.name).filter(Boolean)))
        .sort((a, b) => a.localeCompare(b)),
    [normalizedBrands],
  );
  const categoryOptions = useMemo(() => {
    const values = new Set(BASE_CATEGORY_OPTIONS);
    normalizedBrands.forEach((brand) => {
      if (brand.category) values.add(brand.category);
    });

    return [
      { value: "all", label: "All Categories" },
      ...Array.from(values)
        .sort((a, b) => a.localeCompare(b))
        .map((value) => ({ value, label: value })),
    ];
  }, [normalizedBrands]);

  const originCountryOptions = useMemo(() => {
    const values = new Set(ORIGIN_COUNTRY_OPTIONS);
    normalizedBrands.forEach((brand) => {
      if (brand.originCountry) values.add(brand.originCountry);
    });

    return Array.from(values).sort((a, b) => a.localeCompare(b));
  }, [normalizedBrands]);

  const filteredBrands = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    const list = normalizedBrands.filter((brand) => {
      const matchesQuery =
        !query ||
        brand.name.toLowerCase().includes(query) ||
        brand.slug.includes(query) ||
        brand.category.toLowerCase().includes(query) ||
        brand.websiteLabel.toLowerCase().includes(query);

      const matchesStatus =
        activeFilter === "all" || brand.status === activeFilter;

      const matchesCategory =
        categoryFilter === "all" || brand.category === categoryFilter;
      const matchesBrandName =
        brandNameFilter === "all" || brand.name === brandNameFilter;

      return matchesQuery && matchesStatus && matchesCategory && matchesBrandName;
    });

    return list.sort((a, b) => {
      if (sortBy === "newest") {
        return new Date(b.created_at) - new Date(a.created_at);
      }
      if (sortBy === "oldest") {
        return new Date(a.created_at) - new Date(b.created_at);
      }
      if (sortBy === "products") {
        return b.productCount - a.productCount || a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });
  }, [activeFilter, brandNameFilter, categoryFilter, normalizedBrands, searchTerm, sortBy]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, brandNameFilter, activeFilter, categoryFilter, sortBy]);

  useEffect(() => {
    setAssignedProductsPage(1);
  }, [
    assignedProductsSearch,
    assignedProductsTypeFilter,
    assignedProductsStatusFilter,
    editingId,
  ]);

  useEffect(() => {
    const availableIds = new Set(
      assignedProducts
        .map((product) => Number(product?.id))
        .filter((productId) => Number.isInteger(productId) && productId > 0),
    );
    setSelectedAssignedProductIds((prev) =>
      prev.filter((id) => availableIds.has(Number(id))),
    );
  }, [assignedProducts]);

  const totalBrands = normalizedBrands.length;
  const activeBrands = normalizedBrands.filter(
    (brand) => brand.status === "active",
  ).length;
  const inactiveBrands = normalizedBrands.filter(
    (brand) => brand.status === "inactive",
  ).length;
  const publishedBrands = normalizedBrands.filter(
    (brand) => brand.publishedCount > 0,
  ).length;
  const withoutProductsCount = normalizedBrands.filter(
    (brand) => brand.productCount === 0,
  ).length;
  const now = new Date();
  const newThisMonthCount = normalizedBrands.filter((brand) => {
    const createdAt = new Date(brand.created_at);
    return (
      !Number.isNaN(createdAt.getTime()) &&
      createdAt.getMonth() === now.getMonth() &&
      createdAt.getFullYear() === now.getFullYear()
    );
  }).length;

  const topBrands = useMemo(
    () =>
      [...normalizedBrands]
        .sort(
          (a, b) =>
            b.productCount - a.productCount || a.name.localeCompare(b.name),
        )
        .slice(0, 5),
    [normalizedBrands],
  );

  const maxTopCount = Math.max(
    ...topBrands.map((brand) => brand.productCount),
    1,
  );
  const totalPages = Math.max(1, Math.ceil(filteredBrands.length / PAGE_SIZE));
  const currentPageSafe = Math.min(currentPage, totalPages);
  const startIndex = (currentPageSafe - 1) * PAGE_SIZE;
  const paginatedBrands = filteredBrands.slice(
    startIndex,
    startIndex + PAGE_SIZE,
  );

  const clearFilters = () => {
    setSearchTerm("");
    setBrandNameFilter("all");
    setActiveFilter("all");
    setCategoryFilter("all");
    setSortBy("name");
  };

  const exportBrands = () => {
    const quote = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["Brand", "Logo", "Products", "Categories", "Updated", "Status"],
      ...filteredBrands.map((brand) => [
        brand.name,
        brand.logo,
        brand.productCount,
        brand.category || "Unassigned",
        formatBrandUpdatedDate(brand.updated_at || brand.created_at),
        brand.status,
      ]),
    ];
    const blob = new Blob(
      [rows.map((row) => row.map(quote).join(",")).join("\r\n")],
      { type: "text/csv;charset=utf-8" },
    );
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "MobilesX_Brands.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(url);
  };

  const statCards = [
    {
      label: "Total Brands",
      value: totalBrands,
      helper: "All brands currently available in the platform.",
      icon: FaStore,
      tone: "violet",
    },
    {
      label: "Active Brands",
      value: activeBrands,
      helper: "Visible and ready across publishing flows.",
      icon: FaEye,
      tone: "emerald",
    },
    {
      label: "Published Brands",
      value: publishedBrands,
      helper: "At least one published product is live.",
      icon: FaCheckCircle,
      tone: "blue",
    },
    {
      label: "New This Month",
      value: newThisMonthCount,
      helper: "Brands created during the current month.",
      icon: FaPlus,
      tone: "amber",
    },
    {
      label: "Without Products",
      value: withoutProductsCount,
      helper: "Brands that are not linked to any products yet.",
      icon: FaExclamationCircle,
      tone: "rose",
    },
  ];

  const pageNumbers = Array.from(
    { length: totalPages },
    (_, index) => index + 1,
  ).slice(
    Math.max(0, currentPageSafe - 2),
    Math.max(0, currentPageSafe - 2) + 5,
  );

  const foundedYearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    return Array.from({ length: currentYear - 1950 + 1 }, (_, index) =>
      String(currentYear - index),
    );
  }, []);

  const assignedProductsPublishedCount = useMemo(
    () => assignedProducts.filter((product) => product.isPublished).length,
    [assignedProducts],
  );

  const assignedProductsTypeOptions = useMemo(
    () =>
      Array.from(
        new Set(
          assignedProducts
            .map((product) => product.productType)
            .filter(Boolean),
        ),
      ).sort((left, right) => left.localeCompare(right)),
    [assignedProducts],
  );

  const filteredAssignedProducts = useMemo(() => {
    const query = assignedProductsSearch.trim().toLowerCase();
    return assignedProducts.filter((product) => {
      const matchesQuery =
        !query ||
        product.name.toLowerCase().includes(query) ||
        product.category.toLowerCase().includes(query) ||
        product.model.toLowerCase().includes(query) ||
        product.productTypeLabel.toLowerCase().includes(query);

      const matchesType =
        assignedProductsTypeFilter === "all" ||
        product.productType === assignedProductsTypeFilter;

      const matchesStatus =
        assignedProductsStatusFilter === "all" ||
        (assignedProductsStatusFilter === "published"
          ? product.isPublished
          : !product.isPublished);

      return matchesQuery && matchesType && matchesStatus;
    });
  }, [
    assignedProducts,
    assignedProductsSearch,
    assignedProductsStatusFilter,
    assignedProductsTypeFilter,
  ]);

  const assignedProductsTotalPages = Math.max(
    1,
    Math.ceil(filteredAssignedProducts.length / BRAND_PRODUCT_PAGE_SIZE),
  );
  const assignedProductsPageSafe = Math.min(
    assignedProductsPage,
    assignedProductsTotalPages,
  );
  const assignedProductsStartIndex =
    (assignedProductsPageSafe - 1) * BRAND_PRODUCT_PAGE_SIZE;
  const paginatedAssignedProducts = filteredAssignedProducts.slice(
    assignedProductsStartIndex,
    assignedProductsStartIndex + BRAND_PRODUCT_PAGE_SIZE,
  );
  const visibleAssignedProductIds = paginatedAssignedProducts
    .map((product) => Number(product?.id))
    .filter((productId) => Number.isInteger(productId) && productId > 0);
  const allVisibleAssignedProductsSelected =
    visibleAssignedProductIds.length > 0 &&
    visibleAssignedProductIds.every((productId) =>
      selectedAssignedProductIds.includes(productId),
    );
  const toggleSelectAllVisibleAssignedProducts = () => {
    setSelectedAssignedProductIds((prev) => {
      if (!visibleAssignedProductIds.length) return prev;
      const allSelected = visibleAssignedProductIds.every((productId) =>
        prev.includes(productId),
      );
      if (allSelected) {
        return prev.filter((id) => !visibleAssignedProductIds.includes(id));
      }
      return Array.from(new Set([...prev, ...visibleAssignedProductIds]));
    });
  };

  const editorTitle = isEditing ? "Edit Brand" : "Add New Brand";
  const editorDescription = isEditing
    ? "Update brand information and manage settings."
    : "Create a new brand and add its details.";
  const publicBrandUrl = `${BRAND_PUBLIC_BASE_URL}/${
    formData.slug.trim() || slugifyValue(formData.name)
  }`;
  const editorWebsiteHref = buildWebsiteHref(formData.website);
  const previewLinkHref = formData.website.trim()
    ? editorWebsiteHref
    : publicBrandUrl;

  if (showEditor) {
    return (
      <div >
        <div >
          <span>Dashboard</span>
          <span>&gt;</span>
          <span>Master Data</span>
          <span>&gt;</span>
          <span>Brands</span>
          <span>&gt;</span>
          <span >{editorTitle}</span>
        </div>

        <section >
          <div >
            <div >
              <div>
                <h1 >
                  {editorTitle}
                </h1>
                <p >
                  {editorDescription}
                </p>
              </div>

              <div >
                <button
                  type="button"
                  onClick={closeEditor}

                >
                  <FaChevronLeft  />
                  <span>Back to Brands</span>
                </button>

                {isEditing ? (
                  <button
                    type="button"
                    onClick={() =>
                      window.open(
                        previewLinkHref,
                        "_blank",
                        "noopener,noreferrer",
                      )
                    }

                  >
                    <FaEye  />
                    <span>View Brand</span>
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} >
            <section >
              <h2 >
                Basic Information
              </h2>
              <div >
                <div >
                  <div >
                    <div>
                      <label >
                        Brand Name <span >*</span>
                      </label>
                      <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        placeholder="Enter brand name"

                      />
                    </div>

                    <div>
                      <label >
                        Slug <span >*</span>
                      </label>
                      <input
                        type="text"
                        name="slug"
                        value={formData.slug}
                        onChange={handleChange}
                        placeholder="Enter brand slug"

                      />
                      <p >
                        URL:{" "}
                        <span >{publicBrandUrl}</span>
                      </p>
                    </div>
                  </div>

                  <div>
                    <label >
                      Marketing Name{" "}
                      <span >(Optional)</span>
                    </label>
                    <input
                      type="text"
                      name="marketingName"
                      value={formData.marketingName}
                      onChange={handleChange}
                      placeholder="Enter marketing name"

                    />
                  </div>
                </div>

                <div >
                  <div>
                    <label >
                      Brand Logo <span >*</span>
                    </label>
                    <div >
                      <div >
                        <input
                          type="file"
                          accept="image/*"
                          disabled={isUploading}
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (!file) return;
                            if (file.size > 2 * 1024 * 1024) {
                              toast.warning(
                                "File size too large. Maximum 2MB allowed.",
                                "Upload limit",
                              );
                              return;
                            }
                            handleLogoUpload(file);
                            event.target.value = "";
                          }}

                        />

                        {formData.logo ? (
                          <img
                            src={formData.logo}
                            alt="Brand logo"

                            onError={(event) => {
                              event.target.onerror = null;
                              event.target.src =
                                "https://via.placeholder.com/160?text=Logo";
                            }}
                          />
                        ) : (
                          <div >
                            {isUploading ? (
                              <FaSpinner  />
                            ) : (
                              <FaUpload  />
                            )}
                            <p >
                              {isUploading
                                ? "Uploading logo..."
                                : "Upload logo"}
                            </p>
                            <p >
                              PNG, JPG or SVG (Max. 2MB)
                            </p>
                          </div>
                        )}
                      </div>
                      {formData.logo ? (
                        <div >
                          <button
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({ ...prev, logo: "" }))
                            }

                          >
                            Change Logo
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div>
                    <label >
                      Brand Banner{" "}
                      <span >(Optional)</span>
                    </label>
                    <div >
                      <div >
                        <input
                          type="file"
                          accept="image/*"
                          disabled={isUploading}
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (!file) return;
                            if (file.size > 5 * 1024 * 1024) {
                              toast.warning(
                                "Banner size too large. Maximum 5MB allowed.",
                                "Upload limit",
                              );
                              return;
                            }
                            handleBannerUpload(file);
                            event.target.value = "";
                          }}

                        />

                        {formData.banner ? (
                          <img
                            src={formData.banner}
                            alt="Brand banner"

                            onError={(event) => {
                              event.target.onerror = null;
                              event.target.src =
                                "https://via.placeholder.com/480x112?text=Banner";
                            }}
                          />
                        ) : (
                          <div >
                            {isUploading ? (
                              <FaSpinner  />
                            ) : (
                              <FaUpload  />
                            )}
                            <p >
                              {isUploading
                                ? "Uploading banner..."
                                : "Upload banner"}
                            </p>
                            <p >
                              PNG, JPG or SVG (Max. 5MB)
                            </p>
                          </div>
                        )}
                      </div>
                      {formData.banner ? (
                        <div >
                          <button
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({ ...prev, banner: "" }))
                            }

                          >
                            Change Banner
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section >
              <h2 >
                Additional Details
              </h2>
              <div >
                <div>
                  <label >
                    Origin Country <span >*</span>
                  </label>
                  <select
                    name="originCountry"
                    value={formData.originCountry}
                    onChange={handleChange}

                  >
                    <option value="">Select country</option>
                    {originCountryOptions.map((country) => (
                      <option key={country} value={country}>
                        {country}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label >
                    Founded Year{" "}
                    <span >(Optional)</span>
                  </label>
                  <select
                    name="foundedYear"
                    value={formData.foundedYear}
                    onChange={handleChange}

                  >
                    <option value="">Select year</option>
                    {foundedYearOptions.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label >
                    Website <span >(Optional)</span>
                  </label>
                  <input
                    type="url"
                    name="website"
                    value={formData.website}
                    onChange={handleChange}
                    placeholder="https://example.com"

                  />
                </div>
              </div>

              <div >
                <label >
                  Short Description{" "}
                  <span >(Optional)</span>
                </label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  rows={4}
                  maxLength={200}
                  placeholder="Enter short description about the brand..."

                />
                <div >
                  {formData.description.length} / 200
                </div>
              </div>
            </section>

            <section >
              <h2 >Settings</h2>
              <div >
                <div>
                  <label >
                    Status <span >*</span>
                  </label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleChange}

                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>

                <div>
                  <label >
                    Featured Brand
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        featured: !prev.featured,
                      }))
                    }

                  >
                    <span >
                      Display on homepage featured section
                    </span>
                    <span

                    >
                      <span

                      />
                    </span>
                  </button>
                </div>

                <div>
                  <label >
                    Sort Order <span >*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    name="sortOrder"
                    value={formData.sortOrder}
                    onChange={handleChange}

                  />
                  <p >
                    Lower numbers appear first.
                  </p>
                </div>
              </div>
            </section>

            <section >
              <h2 >
                Meta Information{" "}
                <span >(Optional)</span>
              </h2>
              <div >
                <div>
                  <label >
                    Meta Title
                  </label>
                  <input
                    type="text"
                    name="metaTitle"
                    value={formData.metaTitle}
                    onChange={handleChange}
                    maxLength={60}
                    placeholder="Enter meta title"

                  />
                  <div >
                    {formData.metaTitle.length} / 60
                  </div>
                </div>

                <div>
                  <label >
                    Meta Description
                  </label>
                  <textarea
                    name="metaDescription"
                    value={formData.metaDescription}
                    onChange={handleChange}
                    rows={3}
                    maxLength={160}
                    placeholder="Enter meta description"

                  />
                  <div >
                    {formData.metaDescription.length} / 160
                  </div>
                </div>
              </div>
            </section>

            {isEditing ? (
              <section >
                <div >
                  <div>
                    <h2 >
                      Assigned Products
                    </h2>
                    <p >
                      Review the products already mapped to this brand while you
                      edit its details.
                    </p>
                  </div>

                  <div >
                    <div >
                      <p >
                        Total Mapped
                      </p>
                      <p >
                        {assignedProducts.length}
                      </p>
                    </div>
                    <div >
                      <p >
                        Published
                      </p>
                      <p >
                        {assignedProductsPublishedCount}
                      </p>
                    </div>
                    <div >
                      <p >
                        Draft
                      </p>
                      <p >
                        {Math.max(
                          0,
                          assignedProducts.length - assignedProductsPublishedCount,
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <div >
                  <div >
                    <FaSearch  />
                    <input
                      type="text"
                      value={assignedProductsSearch}
                      onChange={(event) =>
                        setAssignedProductsSearch(event.target.value)
                      }
                      placeholder="Search assigned products..."

                    />
                  </div>

                  <select
                    value={assignedProductsTypeFilter}
                    onChange={(event) =>
                      setAssignedProductsTypeFilter(event.target.value)
                    }

                  >
                    <option value="all">All Types</option>
                    {assignedProductsTypeOptions.map((type) => (
                      <option key={type} value={type}>
                        {formatProductTypeLabel(type)}
                      </option>
                    ))}
                  </select>

                  <select
                    value={assignedProductsStatusFilter}
                    onChange={(event) =>
                      setAssignedProductsStatusFilter(event.target.value)
                    }

                  >
                    <option value="all">All Publish Status</option>
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => fetchAssignedProducts(editingId)}
                    disabled={assignedProductsLoading || !editingId}

                  >
                    {assignedProductsLoading ? (
                      <FaSpinner  />
                    ) : (
                      <FaUpload  />
                    )}
                    <span>Refresh</span>
                  </button>
                </div>

                <div >
                  <span>
                    Selected products:{" "}
                    <span >
                      {selectedAssignedProductIds.length}
                    </span>
                  </span>
                  {selectedAssignedProductIds.length ? (
                    <button
                      type="button"
                      onClick={() => setSelectedAssignedProductIds([])}

                    >
                      Clear Selection
                    </button>
                  ) : null}
                </div>

                {assignedProductsError ? (
                  <div >
                    <FaExclamationCircle  />
                    <span >{assignedProductsError}</span>
                  </div>
                ) : null}

                <div >
                  <div >
                    <CommonTable >
                      <thead>
                        <tr>
                          <th>
                            <input
                              type="checkbox"
                              checked={allVisibleAssignedProductsSelected}
                              onChange={toggleSelectAllVisibleAssignedProducts}

                              aria-label="Select all visible assigned products"
                            />
                          </th>
                          <th>
                            Product
                          </th>
                          <th>
                            Type
                          </th>
                          <th>
                            Category
                          </th>
                          <th>
                            Model / Series
                          </th>
                          <th>
                            Release Year
                          </th>
                          <th>
                            Publish
                          </th>
                          <th>
                            Added On
                          </th>
                          <th>
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {assignedProductsLoading ? (
                          <tr>
                            <td colSpan="9">
                              <FaSpinner  />
                            </td>
                          </tr>
                        ) : paginatedAssignedProducts.length ? (
                          paginatedAssignedProducts.map((product) => {
                            const editPath = getProductEditRoute(
                              product.productType,
                              product.id,
                            );
                            const isSelected =
                              selectedAssignedProductIds.includes(product.id);

                            return (
                            <tr
                              key={product.id}

                            >
                              <td>
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() =>
                                    toggleAssignedProductSelection(product.id)
                                  }

                                  aria-label={`Select ${product.name}`}
                                />
                              </td>
                              <td>
                                <div >
                                  <div >
                                    {product.imageUrl ? (
                                      <img
                                        src={product.imageUrl}
                                        alt={product.name}

                                        onError={(event) => {
                                          event.target.onerror = null;
                                          event.target.src =
                                            "https://via.placeholder.com/72?text=Product";
                                        }}
                                      />
                                    ) : (
                                      <span >
                                        {product.name.slice(0, 2)}
                                      </span>
                                    )}
                                  </div>
                                  <div >
                                    <p >
                                      {product.name}
                                    </p>
                                    <p >
                                      Product ID: {product.id || "Not set"}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td>
                                <EditorStatusChip
                                  label={product.productTypeLabel}
                                  tone="info"

                                />
                              </td>
                              <td>
                                {product.category}
                              </td>
                              <td>
                                {product.model}
                              </td>
                              <td>
                                {product.releaseYear || "Not set"}
                              </td>
                              <td>
                                <EditorStatusChip
                                  label={
                                    product.isPublished ? "Published" : "Draft"
                                  }
                                  tone={
                                    product.isPublished ? "success" : "warning"
                                  }

                                />
                              </td>
                              <td>
                                {formatDate(product.createdAt)}
                              </td>
                              <td>
                                <button
                                  type="button"
                                  onClick={() => handleEditAssignedProduct(product)}
                                  disabled={!editPath}

                                  title={
                                    editPath
                                      ? "Edit product"
                                      : "Edit route not available for this product type"
                                  }
                                >
                                  <FaEdit />
                                </button>
                              </td>
                            </tr>
                          );
                          })
                        ) : (
                          <tr>
                            <td colSpan="9">
                              <div >
                                <div >
                                  <FaStore  />
                                </div>
                                <p >
                                  No assigned products found
                                </p>
                                <p >
                                  {assignedProducts.length
                                    ? "Try adjusting the search or filters."
                                    : "Products mapped to this brand will appear here."}
                                </p>
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </CommonTable>
                  </div>

                  <div className="admin-reference-mobile-cards">
                    {assignedProductsLoading ? (
                      <div >
                        <FaSpinner  />
                      </div>
                    ) : paginatedAssignedProducts.length ? (
                      paginatedAssignedProducts.map((product) => {
                        const editPath = getProductEditRoute(
                          product.productType,
                          product.id,
                        );
                        const isSelected =
                          selectedAssignedProductIds.includes(product.id);

                        return (
                        <article
                          key={`mobile-product-${product.id}`}

                        >
                          <div >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() =>
                                toggleAssignedProductSelection(product.id)
                              }

                              aria-label={`Select ${product.name}`}
                            />
                            <div >
                              {product.imageUrl ? (
                                <img
                                  src={product.imageUrl}
                                  alt={product.name}

                                  onError={(event) => {
                                    event.target.onerror = null;
                                    event.target.src =
                                      "https://via.placeholder.com/72?text=Product";
                                  }}
                                />
                              ) : (
                                <span >
                                  {product.name.slice(0, 2)}
                                </span>
                              )}
                            </div>

                            <div >
                              <h3 >
                                {product.name}
                              </h3>
                              <p >
                                Product ID: {product.id || "Not set"}
                              </p>
                            </div>
                          </div>

                          <div >
                            <EditorStatusChip
                              label={product.productTypeLabel}
                              tone="info"

                            />
                            <EditorStatusChip
                              label={product.isPublished ? "Published" : "Draft"}
                              tone={product.isPublished ? "success" : "warning"}

                            />
                            <button
                              type="button"
                              onClick={() => handleEditAssignedProduct(product)}
                              disabled={!editPath}

                            >
                              <FaEdit  />
                              <span>Edit</span>
                            </button>
                          </div>

                          <div >
                            <div>
                              <p >
                                Category
                              </p>
                              <p >
                                {product.category}
                              </p>
                            </div>
                            <div>
                              <p >
                                Release Year
                              </p>
                              <p >
                                {product.releaseYear || "Not set"}
                              </p>
                            </div>
                            <div>
                              <p >
                                Model / Series
                              </p>
                              <p >
                                {product.model}
                              </p>
                            </div>
                            <div>
                              <p >
                                Added On
                              </p>
                              <p >
                                {formatDate(product.createdAt)}
                              </p>
                            </div>
                          </div>
                        </article>
                      );
                      })
                    ) : (
                      <div >
                        <div >
                          <FaStore  />
                        </div>
                        <p >
                          No assigned products found
                        </p>
                        <p >
                          {assignedProducts.length
                            ? "Try adjusting the search or filters."
                            : "Products mapped to this brand will appear here."}
                        </p>
                      </div>
                    )}
                  </div>

                  <div >
                    <p >
                      Showing{" "}
                      <span >
                        {filteredAssignedProducts.length
                          ? assignedProductsStartIndex + 1
                          : 0}
                      </span>{" "}
                      to{" "}
                      <span >
                        {Math.min(
                          assignedProductsStartIndex + BRAND_PRODUCT_PAGE_SIZE,
                          filteredAssignedProducts.length,
                        )}
                      </span>{" "}
                      of{" "}
                      <span >
                        {filteredAssignedProducts.length}
                      </span>{" "}
                      mapped products
                    </p>

                    <div >
                      <div >
                        {BRAND_PRODUCT_PAGE_SIZE} per page
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setAssignedProductsPage((prev) =>
                            Math.max(prev - 1, 1),
                          )
                        }
                        disabled={assignedProductsPageSafe === 1}

                      >
                        <FaChevronLeft />
                      </button>
                      <div >
                        Page {assignedProductsPageSafe} /{" "}
                        {assignedProductsTotalPages}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setAssignedProductsPage((prev) =>
                            Math.min(prev + 1, assignedProductsTotalPages),
                          )
                        }
                        disabled={
                          assignedProductsPageSafe === assignedProductsTotalPages
                        }

                      >
                        <FaChevronRight />
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            ) : null}

            <div >
              <button
                type="button"
                onClick={closeEditor}

              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={
                  isLoading || isUploading || !formData.name || !formData.logo
                }

              >
                {isLoading ? (
                  <FaSpinner  />
                ) : isEditing ? (
                  <FaSave  />
                ) : (
                  <FaPlus  />
                )}
                <span>{isEditing ? "Save Changes" : "Create Brand"}</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div className="admin-reference-screen admin-reference-brand">
      <div className="admin-reference-heading">
        <div className="admin-reference-heading-copy">
          <h1>Brand management</h1>
          <p>
            Manage brand profiles, logos, catalogue associations and active status.
          </p>
        </div>

        <div className="admin-reference-heading-actions">
          <button
            type="button"
            onClick={handleCreateNew}
            className="admin-action-button is-primary"
          >
            <FaPlus />
            <span>Add brand</span>
          </button>
        </div>
      </div>

      <AdminWorkspaceTabs group="specifications" />

      <div className="admin-reference-summary">
        {statCards.map((card) => (
          <StatCard key={card.label} {...card} />
        ))}
      </div>

      <div className="admin-reference-content">
        <div>
          <div className="admin-reference-brand-list">
            <div className="admin-reference-toolbar admin-reference-brand-toolbar">
              <label className="admin-reference-search">
                <FaSearch />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Search by name, model or SKU..."
                  aria-label="Search brands"
                />
              </label>

              <select
                value={brandNameFilter}
                onChange={(event) => setBrandNameFilter(event.target.value)}
                aria-label="Filter by brand name"
              >
                <option value="all">Search brand name...</option>
                {brandNameOptions.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>

              <select
                value={activeFilter}
                onChange={(event) => setActiveFilter(event.target.value)}
                aria-label="Filter by brand status"
              >
                <option value="all">Status: All</option>
                <option value="active">Status: Active</option>
                <option value="inactive">Status: Inactive</option>
              </select>

              <details className="admin-reference-brand-advanced">
                <summary aria-label="More brand filters">
                  <FaFilter aria-hidden="true" />
                  <span>Filters</span>
                </summary>
                <div>
                  <select
                    value={categoryFilter}
                    onChange={(event) => setCategoryFilter(event.target.value)}
                    aria-label="Filter by category"
                  >
                    {categoryOptions.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                  <select
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value)}
                    aria-label="Sort brands"
                  >
                    <option value="name">Name A-Z</option>
                    <option value="products">Most Products</option>
                    <option value="newest">Newest First</option>
                    <option value="oldest">Oldest First</option>
                  </select>
                  <button type="button" onClick={clearFilters}>Reset</button>
                  <button type="button" onClick={fetchBrands} disabled={isLoading}>Refresh</button>
                </div>
              </details>

              <button
                type="button"
                className="admin-reference-export"
                onClick={exportBrands}
              >
                <FaDownload aria-hidden="true" />
                Export
              </button>
            </div>

            <section className="admin-reference-table-card">
            <div className="admin-reference-table-scroll">
              <CommonTable className="hooks-table-compact">
                <thead>
                  <tr>
                    <th>Brand</th>
                    <th>Logo</th>
                    <th>Products</th>
                    <th>Categories</th>
                    <th>Updated</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr>
                      <td colSpan="7">
                        <FaSpinner  />
                      </td>
                    </tr>
                  ) : paginatedBrands.length ? (
                    paginatedBrands.map((brand) => {
                      const isActive = brand.status === "active";

                      return (
                        <tr key={brand.id}>
                          <td className="hooks-table-brand">{brand.name}</td>
                          <td>
                            <div className="hooks-table-brand-wrap">
                              {brand.logo ? (
                                <img
                                  src={brand.logo}
                                  alt={`${brand.name} logo`}
                                  className="hooks-table-brand-logo"
                                  onError={(event) => {
                                    event.currentTarget.onerror = null;
                                    event.currentTarget.src =
                                      "https://via.placeholder.com/64?text=Logo";
                                  }}
                                />
                              ) : (
                                <span className="hooks-table-brand-placeholder">
                                  {brand.name.slice(0, 1)}
                                </span>
                              )}
                            </div>
                          </td>
                          <td><CountUp end={brand.productCount} duration={0.5} /></td>
                          <td>{brand.category || "Unassigned"}</td>
                          <td>{formatBrandUpdatedDate(brand.updated_at || brand.created_at)}</td>
                          <td>
                            <button
                              type="button"
                              className={`hooks-table-status ${isActive ? "hooks-table-status-published" : "hooks-table-status-draft"}`}
                              onClick={() => toggleStatus(brand)}
                              disabled={statusUpdatingId === brand.id}
                              aria-label={`Set ${brand.name} ${isActive ? "inactive" : "active"}`}
                            >
                              {statusUpdatingId === brand.id ? <FaSpinner aria-hidden="true" /> : isActive ? "Active" : "Inactive"}
                            </button>
                          </td>
                          <td>
                            <div className="hooks-table-actions">
                              <button
                                type="button"
                                onClick={() => handleEdit(brand)}
                                aria-label={`Edit ${brand.name}`}
                                title="Edit brand"
                              >
                                <FaEdit aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className="hooks-table-action-danger"
                                onClick={() => handleDelete(brand)}
                                disabled={brand.productCount > 0}
                                aria-label={`Delete ${brand.name}`}
                                title={brand.productCount > 0 ? "Cannot delete a brand with products" : "Delete brand"}
                              >
                                <FaTrash aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="7">
                        <div >
                          <div >
                            <FaStore  />
                          </div>
                          <p >
                            No brands found
                          </p>
                          <p >
                            Try adjusting your filters or add a new brand.
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </CommonTable>
            </div>

            <div className="admin-reference-mobile-cards admin-reference-brand-cards">
              {isLoading ? (
                <div >
                  <FaSpinner  />
                </div>
              ) : paginatedBrands.length ? (
                paginatedBrands.map((brand) => {
                  const isActive = brand.status === "active";

                  return (
                    <article
                      className="admin-reference-brand-card"
                      key={`mobile-${brand.id}`}
                    >
                      <div >
                        <div className="hooks-table-product">
                          <div className="hooks-table-brand-wrap">
                            {brand.logo ? (
                              <img
                                src={brand.logo}
                                alt={`${brand.name} logo`}
                                className="hooks-table-brand-logo"
                                onError={(event) => {
                                  event.currentTarget.onerror = null;
                                  event.currentTarget.src =
                                    "https://via.placeholder.com/64?text=Logo";
                                }}
                              />
                            ) : (
                              <span className="hooks-table-brand-placeholder">
                                {brand.name.slice(0, 1)}
                              </span>
                            )}
                          </div>

                          <div className="hooks-table-product-copy">
                            <h3 >
                              {brand.name}
                            </h3>
                          </div>
                        </div>

                        <button
                          type="button"
                          className={`hooks-table-status ${isActive ? "hooks-table-status-published" : "hooks-table-status-draft"}`}
                          onClick={() => toggleStatus(brand)}
                          disabled={statusUpdatingId === brand.id}
                          aria-label={`Set ${brand.name} ${isActive ? "inactive" : "active"}`}
                        >
                          {statusUpdatingId === brand.id ? <FaSpinner aria-hidden="true" /> : isActive ? "Active" : "Inactive"}
                        </button>
                      </div>

                      <div >
                        <div>
                          <p >
                            Category
                          </p>
                          <p >
                            {brand.category || "Unassigned"}
                          </p>
                        </div>
                        <div>
                          <p >
                            Products
                          </p>
                          <p >
                            {brand.productCount}
                          </p>
                        </div>
                        <div>
                          <p >
                            Updated
                          </p>
                          <p >
                            {formatBrandUpdatedDate(brand.updated_at || brand.created_at)}
                          </p>
                        </div>
                      </div>

                      <div className="hooks-table-actions">
                        <button
                          type="button"
                          onClick={() => handleEdit(brand)}
                          aria-label={`Edit ${brand.name}`}
                        >
                          <FaEdit aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(brand)}
                          disabled={brand.productCount > 0}
                          className="hooks-table-action-danger"
                          aria-label={`Delete ${brand.name}`}
                        >
                          <FaTrash aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  );
                })
              ) : (
                <div >
                  <div >
                    <FaStore  />
                  </div>
                  <p >
                    No brands found
                  </p>
                  <p >
                    Try adjusting your filters or add a new brand.
                  </p>
                </div>
              )}
            </div>

            <div className="admin-reference-pagination">
              <div >
                <p >
                  Showing {filteredBrands.length ? startIndex + 1 : 0}-
                  {Math.min(startIndex + PAGE_SIZE, filteredBrands.length)} of{" "}
                  {filteredBrands.length.toLocaleString()} records
                </p>

                <div className="admin-reference-pagination-controls">
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((prev) => Math.max(prev - 1, 1))
                    }
                    disabled={currentPageSafe === 1}

                  >
                    <FaChevronLeft />
                  </button>

                  {pageNumbers.map((page) => (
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

                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                    }
                    disabled={currentPageSafe === totalPages}

                  >
                    <FaChevronRight />
                  </button>
                </div>
              </div>
            </div>
          </section>
          </div>
        </div>

        <aside >
          <section >
            <div >
              <h2 >
                Brand Overview
              </h2>
            </div>
            <div >
              <BrandOverviewRing
                activeCount={activeBrands}
                inactiveCount={inactiveBrands}
                total={totalBrands}
              />
            </div>
          </section>

          <section >
            <div

            >
              <h2 >
                Top Brands by Products
              </h2>
              <button
                type="button"
                onClick={() => {
                  setSortBy("products");
                  setCurrentPage(1);
                }}

              >
                View All
              </button>
            </div>
            <div >
              {topBrands.length ? (
                topBrands.map((brand, index) => (
                  <div
                    key={`top-${brand.id}`}

                  >
                    <span >
                      {index + 1}.
                    </span>
                    <div >
                      <div >
                        <span >
                          {brand.name}
                        </span>
                      </div>
                      <div >
                        <div


                        />
                      </div>
                    </div>
                    <span >
                      {brand.productCount}
                    </span>
                  </div>
                ))
              ) : (
                <p >
                  No product-linked brands are available yet.
                </p>
              )}
            </div>
          </section>

          <section >
            <div >
              <h2 >
                Quick Actions
              </h2>
            </div>
            <div >
              <button
                type="button"
                onClick={handleCreateNew}

              >
                <FaPlus  />
                <span>Add New Brand</span>
              </button>

              <button
                type="button"
                onClick={fetchBrands}

              >
                <FaUpload  />
                <span>Refresh Brand List</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveFilter("active");
                  setCurrentPage(1);
                }}

              >
                <FaEye  />
                <span>Show Active Brands</span>
              </button>

              <button
                type="button"
                onClick={clearFilters}

              >
                <FaSearch  />
                <span>Clear Filters</span>
              </button>
            </div>
          </section>

          <section >
            <div >
              <h2 >
                Need Help?
              </h2>
            </div>
            <div >
              <p>
                Brands created here feed the selection lists used across create
                and edit product flows in the admin app.
              </p>
              <p>
                Last refreshed:{" "}
                <span >
                  {formatDate(new Date())}
                </span>
              </p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};

export default Brand;
