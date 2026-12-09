import CommonTable from "./Ui/CommonTable";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FaCheckCircle,
  FaChevronLeft,
  FaChevronRight,
  FaDownload,
  FaEdit,
  FaExclamationCircle,
  FaEye,
  FaEyeSlash,
  FaFilter,
  FaImage,
  FaPlus,
  FaSave,
  FaSearch,
  FaSpinner,
  FaStore,
  FaTimes,
  FaTrash,
  FaUpload,
} from "react-icons/fa";
import AdminWorkspaceTabs from "./Ui/AdminWorkspaceTabs";
import Cookies from "js-cookie";
import { buildUrl } from "../api";
import { uploadToCloudinary } from "../config/cloudinary";
import { requestDeleteApproval } from "../utils/deleteApproval";
import {
  EditorStatusChip,
  editorFieldClassName,
  editorGhostButtonClassName,
  editorPrimaryButtonClassName,
} from "./MobileEditorUi";

const CARD_CLASS =
  "overflow-hidden rounded-md border border-slate-200 bg-transparent shadow-none";
const PANEL_HEADER_CLASS = "border-b border-slate-200 px-3 py-4 sm:px-4";
const pageFieldClassName = `${editorFieldClassName} rounded-md border-slate-200 bg-transparent shadow-none`;
const pageGhostButtonClassName = `${editorGhostButtonClassName} rounded-md border-slate-200 bg-transparent px-4 shadow-none`;
const pagePrimaryButtonClassName = `${editorPrimaryButtonClassName} rounded-md px-4 shadow-none`;
const editorCardClassName =
  "overflow-hidden rounded-md border border-slate-200 bg-white shadow-[0_20px_45px_-38px_rgba(15,23,42,0.35)]";
const editorHeaderClassName =
  "border-b border-slate-200 bg-slate-50/70 px-3 py-4 sm:px-4";
const editorFieldClassNameLocal =
  "h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#4C35F2] focus:ring-0";
const editorTextareaClassNameLocal =
  "w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#4C35F2] focus:ring-0";

const STATUS_OPTIONS = [
  { value: "all", label: "All Status" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

const STORE_EDITOR_URL_PREFIX = "https://www.hooks.in/stores/";
const STORE_TYPE_OPTIONS = [
  "Marketplace",
  "Retailer",
  "Brand Store",
  "Official Store",
  "Reseller",
];
const PRODUCT_CATEGORY_OPTIONS = [
  "All Categories",
  "Smartphones",
  "Laptops",
  "Home Appliances",
  "Tablets",
  "Wearables",
  "Audio",
];
const PAYMENT_METHOD_OPTIONS = [
  "Visa",
  "Mastercard",
  "American Express",
  "UPI",
  "PayPal",
  "Net Banking",
  "Cash on Delivery",
];
const COUNTRY_OPTIONS = [
  "United States",
  "India",
  "United Kingdom",
  "Canada",
  "Germany",
  "Australia",
  "France",
  "Japan",
];
const COUNTRY_STATE_MAP = {
  "United States": [
    "California",
    "Florida",
    "New York",
    "Texas",
    "Washington",
  ],
  India: ["Delhi", "Karnataka", "Maharashtra", "Tamil Nadu", "Telangana"],
  "United Kingdom": ["England", "Scotland", "Wales"],
  Canada: ["Alberta", "British Columbia", "Ontario", "Quebec"],
  Germany: ["Bavaria", "Berlin", "Hamburg", "Hesse"],
  Australia: ["New South Wales", "Queensland", "Victoria", "Western Australia"],
  France: ["Ile-de-France", "Nouvelle-Aquitaine", "Occitanie"],
  Japan: ["Aichi", "Osaka", "Tokyo"],
};
const COUNTRY_PHONE_CODES = {
  "United States": "+1",
  India: "+91",
  "United Kingdom": "+44",
  Canada: "+1",
  Germany: "+49",
  Australia: "+61",
  France: "+33",
  Japan: "+81",
};

const createEmptyFormData = () => ({
  name: "",
  slug: "",
  logo: "",
  banner: "",
  website: "",
  short_description: "",
  type: "",
  status: "active",
  owner_name: "",
  owner_email: "",
  owner_phone_code: "+1",
  owner_phone: "",
  country: "",
  state: "",
  city: "",
  address: "",
  postal_code: "",
  established_year: "",
  products_sold: "All Categories",
  payment_methods: [],
  shipping_available: true,
  verified: true,
});

const resolveText = (...values) => {
  for (const value of values) {
    if (value === null || value === undefined) continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return "";
};

const slugifyValue = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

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

const resolveLogo = (store) =>
  normalizeAssetUrl(
    resolveText(store?.logo, store?.image, store?.logo_url, store?.image_url),
  );

const resolveBanner = (store) =>
  normalizeAssetUrl(
    resolveText(
      store?.banner,
      store?.banner_url,
      store?.cover_image,
      store?.hero_image,
      store?.header_image,
    ),
  );

const resolveProductCount = (store) => {
  const raw =
    store?.products_count ??
    store?.product_count ??
    store?.products ??
    store?.linked_products ??
    store?.total_products ??
    0;

  if (Array.isArray(raw)) return raw.length;
  const numeric = Number(raw);
  return Number.isFinite(numeric) ? numeric : 0;
};

const resolveVerification = (store) => {
  if (typeof store?.verified === "boolean") return store.verified;
  if (typeof store?.is_verified === "boolean") return store.is_verified;
  if (typeof store?.verification_status === "string") {
    return store.verification_status.toLowerCase() === "verified";
  }
  return String(store?.status || "").toLowerCase() === "active";
};

const resolveOwner = (store) =>
  resolveText(
    store?.owner,
    store?.owner_name,
    store?.company,
    store?.company_name,
    store?.business_name,
    "Not set",
  );

const resolveCountry = (store) =>
  resolveText(
    store?.country,
    store?.country_name,
    store?.region,
    store?.location,
    "Not set",
  );

const resolveStoreType = (store) =>
  resolveText(store?.type, store?.store_type, store?.category, "Online Store");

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
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not set";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

const formatDateTime = (value) => {
  if (!value) return "Not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not set";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const normalizeStringArray = (value) => {
  if (Array.isArray(value)) {
    return value
      .map((item) => resolveText(item))
      .filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
};

const resolveWebsite = (store) =>
  resolveText(store?.website, store?.store_url, store?.url, store?.site_url);

const resolveShortDescription = (store) =>
  resolveText(store?.short_description, store?.description, store?.about);

const resolveOwnerEmail = (store) =>
  resolveText(store?.owner_email, store?.email, store?.contact_email);

const resolveOwnerPhone = (store) =>
  resolveText(store?.owner_phone, store?.phone, store?.contact_phone);

const resolveOwnerPhoneCode = (store) =>
  resolveText(store?.owner_phone_code, store?.phone_code, store?.dial_code, "+1");

const resolveState = (store) =>
  resolveText(store?.state, store?.state_name, store?.province);

const resolveCity = (store) => resolveText(store?.city);

const resolveAddress = (store) =>
  resolveText(store?.address, store?.full_address, store?.street_address);

const resolvePostalCode = (store) =>
  resolveText(store?.postal_code, store?.zip_code, store?.zip);

const resolveEstablishedYear = (store) =>
  resolveText(store?.established_year, store?.founded_year, store?.launch_year);

const resolvePrimaryCategory = (store) =>
  resolveText(
    store?.products_sold,
    Array.isArray(store?.categories) ? store.categories[0] : "",
    store?.product_category,
    "All Categories",
  );

const resolvePaymentMethods = (store) =>
  normalizeStringArray(
    store?.payment_methods ?? store?.paymentMethods ?? store?.payment_options,
  );

const resolveShippingAvailability = (store) => {
  if (typeof store?.shipping_available === "boolean") {
    return store.shipping_available;
  }
  if (typeof store?.shippingAvailable === "boolean") {
    return store.shippingAvailable;
  }
  if (typeof store?.shipping_available === "string") {
    return store.shipping_available.toLowerCase() !== "no";
  }
  return true;
};

const resolveUpdatedBy = (store) =>
  resolveText(
    store?.updated_by,
    store?.updatedBy,
    store?.created_by,
    store?.createdBy,
    "Admin",
  );

const getCountryFlag = (country) => {
  const lookup = {
    "united states": "US",
    usa: "US",
    us: "US",
    india: "IN",
    uk: "GB",
    "united kingdom": "GB",
    canada: "CA",
    germany: "DE",
    australia: "AU",
    france: "FR",
    japan: "JP",
  };

  const normalized = String(country || "").trim().toLowerCase();
  const code = lookup[normalized] || normalized.toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return "";

  return String.fromCodePoint(
    ...[...code].map((char) => 127397 + char.charCodeAt(0)),
  );
};

function StoresOverviewRing({ active, inactive, unverified }) {
  const total = active + inactive + unverified || 1;
  const activeDeg = (active / total) * 360;
  const inactiveDeg = ((active + inactive) / total) * 360;

  return (
    <div >
      <div


      >
        <div >
          <span >
            {active + inactive}
          </span>
          <span >Total</span>
        </div>
      </div>

      <div >
        <div >
          <div >
            <span  />
            <span >Active</span>
          </div>
          <span >
            {active} ({((active / total) * 100).toFixed(1)}%)
          </span>
        </div>
        <div >
          <div >
            <span  />
            <span >Inactive</span>
          </div>
          <span >
            {inactive} ({((inactive / total) * 100).toFixed(1)}%)
          </span>
        </div>
        <div >
          <div >
            <span  />
            <span >Unverified</span>
          </div>
          <span >
            {unverified} ({((unverified / total) * 100).toFixed(1)}%)
          </span>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, helper, icon: Icon, toneClass }) {
  return (
    <div >
      <div >
        <div>
          <p >{label}</p>
          <p >
            {value}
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

const OnlineStoreManagement = () => {
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState(createEmptyFormData());
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [toasts, setToasts] = useState([]);
  const [assetPreviews, setAssetPreviews] = useState({ logo: "", banner: "" });
  const [uploadingField, setUploadingField] = useState("");
  const logoInputRef = useRef(null);
  const bannerInputRef = useRef(null);
  const itemsPerPage = 5;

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

  const fetchStores = async (silent = false) => {
    setLoading(true);
    setError("");

    try {
      const token = Cookies.get("authToken");
      const response = await fetch(buildUrl("/api/online-stores"), {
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
      else if (data && Array.isArray(data.stores)) rows = data.stores;
      else if (data && Array.isArray(data.data)) rows = data.data;
      else rows = data || [];

      setStores(rows);
      if (!rows.length) setShowForm(true);
      if (!silent) {
        showToast("Refreshed", "Store list updated successfully.", "success");
      }
    } catch (err) {
      console.error("Failed to fetch stores:", err);
      setError(err.message || "Failed to load stores");
      showToast("Error", "Failed to load stores.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStores(true);
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, typeFilter]);

  const normalizedStores = useMemo(
    () =>
      stores.map((store) => ({
        ...store,
        status:
          String(store?.status || "").toLowerCase() === "inactive"
            ? "inactive"
            : "active",
        displayName: resolveText(store?.name, "Untitled Store"),
        slug: resolveText(store?.slug, slugifyValue(store?.name)),
        ownerLabel: resolveOwner(store),
        ownerEmail: resolveOwnerEmail(store),
        ownerPhone: resolveOwnerPhone(store),
        ownerPhoneCode: resolveOwnerPhoneCode(store),
        countryLabel: resolveCountry(store),
        countryFlag: getCountryFlag(resolveCountry(store)),
        stateLabel: resolveState(store),
        cityLabel: resolveCity(store),
        addressLabel: resolveAddress(store),
        postalCodeLabel: resolvePostalCode(store),
        typeLabel: resolveStoreType(store),
        website: resolveWebsite(store),
        websiteHref: buildWebsiteHref(resolveWebsite(store)),
        websiteLabel: formatWebsiteLabel(resolveWebsite(store)),
        logoUrl: resolveLogo(store),
        bannerUrl: resolveBanner(store),
        shortDescription: resolveShortDescription(store),
        establishedYear: resolveEstablishedYear(store),
        primaryCategory: resolvePrimaryCategory(store),
        paymentMethods: resolvePaymentMethods(store),
        shippingAvailable: resolveShippingAvailability(store),
        productsCount: resolveProductCount(store),
        verified: resolveVerification(store),
        lastVerifiedLabel: formatDate(
          resolveText(
            store?.last_verified_at,
            store?.lastVerifiedAt,
            store?.last_verified,
            store?.lastVerified,
            store?.verified_at,
            store?.verifiedAt,
          ),
        ),
        createdLabel: formatDate(store?.created_at || store?.createdAt),
        createdDetailedLabel: formatDateTime(
          store?.created_at || store?.createdAt,
        ),
        updatedDetailedLabel: formatDateTime(
          store?.updated_at ||
            store?.updatedAt ||
            store?.created_at ||
            store?.createdAt,
        ),
        updatedByLabel: resolveUpdatedBy(store),
      })),
    [stores],
  );

  const uniqueCountries = useMemo(
    () =>
      Array.from(
        new Set(
          normalizedStores
            .map((store) => store.countryLabel)
            .filter((value) => value && value !== "Not set"),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [normalizedStores],
  );

  const uniqueTypes = useMemo(
    () =>
      Array.from(
        new Set(
          normalizedStores
            .map((store) => store.typeLabel)
            .filter((value) => value && value !== "Online Store"),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [normalizedStores],
  );

  const editingStore = useMemo(
    () => normalizedStores.find((store) => store.id === editingId) || null,
    [normalizedStores, editingId],
  );

  const availableStoreTypes = useMemo(
    () =>
      Array.from(
        new Set([...STORE_TYPE_OPTIONS, ...uniqueTypes, formData.type].filter(Boolean)),
      ).sort((a, b) => a.localeCompare(b)),
    [formData.type, uniqueTypes],
  );

  const availableCountries = useMemo(
    () =>
      Array.from(
        new Set(
          [...COUNTRY_OPTIONS, ...uniqueCountries, formData.country].filter(Boolean),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [formData.country, uniqueCountries],
  );

  const stateOptions = useMemo(() => {
    if (COUNTRY_STATE_MAP[formData.country]?.length) {
      return COUNTRY_STATE_MAP[formData.country];
    }
    return formData.state ? [formData.state] : [];
  }, [formData.country, formData.state]);

  const availableProductCategories = useMemo(
    () =>
      Array.from(
        new Set([...PRODUCT_CATEGORY_OPTIONS, formData.products_sold].filter(Boolean)),
      ),
    [formData.products_sold],
  );

  const availablePaymentMethods = useMemo(
    () =>
      Array.from(
        new Set([...PAYMENT_METHOD_OPTIONS, ...formData.payment_methods].filter(Boolean)),
      ),
    [formData.payment_methods],
  );

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const years = Array.from({ length: 36 }, (_, index) =>
      String(currentYear - index),
    );
    if (formData.established_year) {
      years.unshift(String(formData.established_year));
    }
    return Array.from(new Set(years)).sort((a, b) => Number(b) - Number(a));
  }, [formData.established_year]);

  const previewSlug = formData.slug.trim() || slugifyValue(formData.name);
  const previewStoreUrl = `${STORE_EDITOR_URL_PREFIX}${
    previewSlug || "enter-store-slug"
  }`;
  const previewWebsiteHref = buildWebsiteHref(formData.website);
  const previewWebsiteLabel = formatWebsiteLabel(formData.website);
  const previewStatusTone = formData.status === "active" ? "success" : "danger";
  const previewDescription =
    formData.short_description.trim() ||
    "Short description will appear here for this store.";
  const logoPreviewUrl = assetPreviews.logo || formData.logo;
  const bannerPreviewUrl = assetPreviews.banner || formData.banner;
  const isUploadingLogo = uploadingField === "logo";
  const isUploadingBanner = uploadingField === "banner";
  const editorTitle = editingId ? "Edit Store" : "Add New Store";
  const editorDescription = editingId
    ? "Update store information and manage settings."
    : "Create a new store and add its details.";

  const recentActivity = useMemo(() => {
    if (!editingStore) return [];

    const activity = [
      {
        title: "Store updated",
        detail: editingStore.updatedDetailedLabel,
        helper: `by ${editingStore.updatedByLabel}`,
        tone: "emerald",
      },
      editingStore.bannerUrl
        ? {
            title: "Banner updated",
            detail: editingStore.updatedDetailedLabel,
            helper: `by ${editingStore.updatedByLabel}`,
            tone: "blue",
          }
        : null,
      {
        title: "Store created",
        detail: editingStore.createdDetailedLabel,
        helper: `by ${editingStore.updatedByLabel}`,
        tone: "violet",
      },
    ];

    return activity.filter(Boolean);
  }, [editingStore]);

  const filteredStores = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return normalizedStores
      .filter((store) => {
        if (statusFilter !== "all" && store.status !== statusFilter) {
          return false;
        }
        if (typeFilter !== "all" && store.typeLabel !== typeFilter) {
          return false;
        }
        if (!query) return true;

        return (
          store.displayName.toLowerCase().includes(query) ||
          store.slug.toLowerCase().includes(query) ||
          store.ownerLabel.toLowerCase().includes(query)
        );
      })
      .sort(
        (a, b) =>
          b.productsCount - a.productsCount ||
          new Date(b.created_at || 0) - new Date(a.created_at || 0) ||
          a.displayName.localeCompare(b.displayName),
      );
  }, [normalizedStores, searchTerm, statusFilter, typeFilter]);

  const totalStores = normalizedStores.length;
  const activeStores = normalizedStores.filter(
    (store) => store.status === "active",
  ).length;
  const inactiveStores = normalizedStores.filter(
    (store) => store.status === "inactive",
  ).length;
  const verifiedStores = normalizedStores.filter((store) => store.verified).length;
  const unverifiedStores = totalStores - verifiedStores;
  const topStores = filteredStores.slice(0, 5);
  const maxProducts = Math.max(...filteredStores.map((store) => store.productsCount), 1);

  const totalPages = Math.max(1, Math.ceil(filteredStores.length / itemsPerPage));
  const currentPageSafe = Math.min(currentPage, totalPages);
  const pageWindowStart = Math.max(
    1,
    Math.min(currentPageSafe, totalPages - 3),
  );
  const visiblePageNumbers = Array.from(
    { length: Math.min(totalPages, 4) },
    (_, index) => pageWindowStart + index,
  );
  const startIndex = (currentPageSafe - 1) * itemsPerPage;
  const paginatedStores = filteredStores.slice(
    startIndex,
    startIndex + itemsPerPage,
  );
  const resetForm = () => {
    setFormData(createEmptyFormData());
    setAssetPreviews({ logo: "", banner: "" });
    setEditingId(null);
  };

  const closeForm = () => {
    resetForm();
    setShowForm(false);
  };

  const handleAddNew = () => {
    resetForm();
    setShowForm(true);
  };

  const handleInputChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => {
      const next = { ...prev, [name]: value };

      if (name === "name") {
        const prevAutoSlug = !prev.slug || prev.slug === slugifyValue(prev.name);
        if (prevAutoSlug) {
          next.slug = slugifyValue(value);
        }
      }

      if (name === "short_description") {
        next.short_description = value.slice(0, 200);
      }

      if (name === "country") {
        const previousCountryCode = COUNTRY_PHONE_CODES[prev.country];
        if (
          !prev.owner_phone_code ||
          prev.owner_phone_code === previousCountryCode
        ) {
          next.owner_phone_code =
            COUNTRY_PHONE_CODES[value] || prev.owner_phone_code || "+1";
        }

        if (
          next.state &&
          COUNTRY_STATE_MAP[value]?.length &&
          !COUNTRY_STATE_MAP[value].includes(next.state)
        ) {
          next.state = "";
        }
      }

      return next;
    });
  };

  const togglePaymentMethod = (method) => {
    setFormData((prev) => ({
      ...prev,
      payment_methods: prev.payment_methods.includes(method)
        ? prev.payment_methods.filter((item) => item !== method)
        : [...prev.payment_methods, method],
    }));
  };

  const handleAssetUpload = (field) => async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const validTypes = [
      "image/jpeg",
      "image/png",
      "image/jpg",
      "image/svg+xml",
      "image/webp",
    ];

    if (!validTypes.includes(file.type)) {
      showToast(
        "Error",
        "Please upload a valid image (JPEG, PNG, SVG, WebP).",
        "error",
      );
      event.target.value = "";
      return;
    }

    const sizeLimitMb = field === "banner" ? 5 : 2;
    if (file.size > sizeLimitMb * 1024 * 1024) {
      showToast(
        "Error",
        `Image size should be less than ${sizeLimitMb}MB.`,
        "error",
      );
      event.target.value = "";
      return;
    }

    setUploadingField(field);

    try {
      const reader = new FileReader();
      reader.onloadend = () =>
        setAssetPreviews((prev) => ({ ...prev, [field]: reader.result }));
      reader.readAsDataURL(file);

      const data = await uploadToCloudinary(
        file,
        field === "banner" ? "banners" : "brands",
      );
      if (!data?.secure_url) {
        throw new Error("No secure_url returned from upload");
      }

      setFormData((prev) => ({
        ...prev,
        [field]: data.secure_url,
      }));
      setAssetPreviews((prev) => ({ ...prev, [field]: data.secure_url }));
      showToast(
        "Uploaded",
        field === "banner"
          ? "Store banner uploaded successfully."
          : "Store logo uploaded successfully.",
        "success",
      );
    } catch (err) {
      console.error("Image upload error:", err);
      showToast("Error", "Failed to upload image.", "error");
    } finally {
      setUploadingField("");
      event.target.value = "";
    }
  };

  const triggerAssetInput = (field) => {
    if (field === "banner") {
      bannerInputRef.current?.click();
      return;
    }
    logoInputRef.current?.click();
  };

  const clearAsset = (field) => {
    setFormData((prev) => ({ ...prev, [field]: "" }));
    setAssetPreviews((prev) => ({ ...prev, [field]: "" }));
  };

  const handleEdit = (store) => {
    setFormData({
      name: store.displayName || "",
      slug: store.slug || slugifyValue(store.displayName),
      logo: store.logoUrl || "",
      banner: store.bannerUrl || "",
      website: store.website || "",
      short_description: store.shortDescription || "",
      type: store.typeLabel === "Online Store" ? "" : store.typeLabel,
      status: store.status || "active",
      owner_name: store.ownerLabel === "Not set" ? "" : store.ownerLabel,
      owner_email: store.ownerEmail || "",
      owner_phone_code: store.ownerPhoneCode || "+1",
      owner_phone: store.ownerPhone || "",
      country: store.countryLabel === "Not set" ? "" : store.countryLabel,
      state: store.stateLabel || "",
      city: store.cityLabel || "",
      address: store.addressLabel || "",
      postal_code: store.postalCodeLabel || "",
      established_year: store.establishedYear || "",
      products_sold: store.primaryCategory || "All Categories",
      payment_methods: store.paymentMethods || [],
      shipping_available: store.shippingAvailable,
      verified: store.verified,
    });
    setAssetPreviews({
      logo: store.logoUrl || "",
      banner: store.bannerUrl || "",
    });
    setEditingId(store.id);
    setShowForm(true);
  };

  const handleSave = async () => {
    const trimmedName = formData.name.trim();
    const finalSlug = previewSlug.trim();
    const trimmedWebsite = formData.website.trim();
    const trimmedEmail = formData.owner_email.trim();
    const trimmedType = formData.type.trim();

    if (!trimmedName) {
      showToast("Validation", "Store name is required.", "error");
      return;
    }

    if (!finalSlug) {
      showToast("Validation", "Store slug is required.", "error");
      return;
    }

    if (!formData.logo.trim()) {
      showToast("Validation", "Store logo is required.", "error");
      return;
    }

    if (!trimmedType) {
      showToast("Validation", "Store type is required.", "error");
      return;
    }

    if (!trimmedWebsite) {
      showToast("Validation", "Website URL is required.", "error");
      return;
    }

    if (
      trimmedEmail &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)
    ) {
      showToast("Validation", "Enter a valid owner email address.", "error");
      return;
    }

    setSaving(true);
    try {
      const token = Cookies.get("authToken");
      const method = editingId ? "PUT" : "POST";
      const endpoint = editingId
        ? buildUrl(`/api/online-stores/${editingId}`)
        : buildUrl("/api/online-stores");
      const payload = {
        name: trimmedName,
        slug: finalSlug,
        logo: formData.logo.trim(),
        image: formData.logo.trim(),
        banner: formData.banner.trim(),
        banner_url: formData.banner.trim(),
        website: trimmedWebsite,
        url: trimmedWebsite,
        store_url: trimmedWebsite,
        short_description: formData.short_description.trim(),
        description: formData.short_description.trim(),
        type: trimmedType,
        store_type: trimmedType,
        status: formData.status,
        owner_name: formData.owner_name.trim(),
        owner_email: trimmedEmail,
        owner_phone_code: formData.owner_phone_code.trim(),
        owner_phone: formData.owner_phone.trim(),
        phone_code: formData.owner_phone_code.trim(),
        phone: formData.owner_phone.trim(),
        country: formData.country.trim(),
        state: formData.state.trim(),
        province: formData.state.trim(),
        city: formData.city.trim(),
        address: formData.address.trim(),
        full_address: formData.address.trim(),
        postal_code: formData.postal_code.trim(),
        zip_code: formData.postal_code.trim(),
        established_year: formData.established_year
          ? String(formData.established_year)
          : "",
        products_sold: formData.products_sold,
        categories: formData.products_sold ? [formData.products_sold] : [],
        product_category: formData.products_sold,
        payment_methods: formData.payment_methods,
        payment_options: formData.payment_methods.join(", "),
        shipping_available: formData.shipping_available,
        verified: formData.verified,
      };

      const response = await fetch(endpoint, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Save failed");
      }

      const data = await response.json();
      const apiStore = data.data || data;
      const savedStore = {
        ...payload,
        ...apiStore,
        id: apiStore?.id ?? editingId ?? Date.now(),
      };

      if (editingId) {
        setStores((prev) =>
          prev.map((store) => (store.id === editingId ? savedStore : store)),
        );
        showToast("Saved", "Store updated successfully.", "success");
      } else {
        setStores((prev) => [savedStore, ...prev]);
        showToast("Saved", "Store added successfully.", "success");
      }

      closeForm();
    } catch (err) {
      console.error("Save error:", err);
      showToast("Error", err.message || "Failed to save store.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (store) => {
    const deleteApproval = requestDeleteApproval({
      itemName: store.name,
      itemLabel: "store",
    });
    if (!deleteApproval) return;
    if (deleteApproval.error) {
      showToast("Delete Blocked", deleteApproval.error, "error");
      return;
    }

    setSaving(true);
    try {
      const token = Cookies.get("authToken");
      const response = await fetch(buildUrl(`/api/online-stores/${store.id}`), {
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

      setStores((prev) => prev.filter((item) => item.id !== store.id));
      if (editingId === store.id) {
        closeForm();
      }
      showToast("Deleted", "Store removed successfully.", "success");
    } catch (err) {
      console.error("Delete error:", err);
      showToast("Error", "Failed to delete store.", "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (store) => {
    setSaving(true);
    try {
      const token = Cookies.get("authToken");
      const newStatus = store.status === "active" ? "inactive" : "active";

      const response = await fetch(
        buildUrl(`/api/online-stores/${store.id}/status`),
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: token ? `Bearer ${token}` : "",
          },
          body: JSON.stringify({ status: newStatus }),
        },
      );

      if (!response.ok) {
        throw new Error("Status update failed");
      }

      setStores((prev) =>
        prev.map((item) =>
          item.id === store.id ? { ...item, status: newStatus } : item,
        ),
      );
      showToast("Updated", `"${store.name}" marked as ${newStatus}.`, "success");
    } catch (err) {
      console.error("Status toggle error:", err);
      showToast("Error", "Failed to update status.", "error");
    } finally {
      setSaving(false);
    }
  };

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
    setTypeFilter("all");
  };

  const exportStores = () => {
    const quote = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["Store", "Type", "Product Links", "Country", "Last Verified", "Status"],
      ...filteredStores.map((store) => [
        store.displayName,
        store.typeLabel,
        store.productsCount,
        store.countryLabel,
        store.lastVerifiedLabel,
        store.status,
      ]),
    ];
    const blob = new Blob(
      [rows.map((row) => row.map(quote).join(",")).join("\r\n")],
      { type: "text/csv;charset=utf-8" },
    );
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "MobilesX_Stores.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(url);
  };

  const statCards = [
    {
      label: "Total Stores",
      value: totalStores.toLocaleString(),
      helper: "All registered online stores in the current dataset.",
      icon: FaStore,
      toneClass: "border-violet-200 text-violet-600",
    },
    {
      label: "Active Stores",
      value: activeStores.toLocaleString(),
      helper: "Stores currently available for product mapping.",
      icon: FaEye,
      toneClass: "border-emerald-200 text-emerald-600",
    },
    {
      label: "Inactive Stores",
      value: inactiveStores.toLocaleString(),
      helper: "Stores that are disabled right now.",
      icon: FaEyeSlash,
      toneClass: "border-amber-200 text-amber-600",
    },
    {
      label: "Verified Stores",
      value: verifiedStores.toLocaleString(),
      helper: "Stores passing the current verification rule.",
      icon: FaCheckCircle,
      toneClass: "border-blue-200 text-blue-600",
    },
    {
      label: "Unverified Stores",
      value: unverifiedStores.toLocaleString(),
      helper: "Stores that still need verification.",
      icon: FaExclamationCircle,
      toneClass: "border-rose-200 text-rose-600",
    },
  ];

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

        <input
          ref={logoInputRef}
          type="file"
          accept="image/jpeg,image/png,image/jpg,image/svg+xml,image/webp"
          onChange={handleAssetUpload("logo")}

        />
        <input
          ref={bannerInputRef}
          type="file"
          accept="image/jpeg,image/png,image/jpg,image/svg+xml,image/webp"
          onChange={handleAssetUpload("banner")}

        />

        <div >
          <div >
            <div>
              <h1 >
                {editorTitle}
              </h1>
              <p >{editorDescription}</p>
            </div>

            <div >
              <button
                type="button"
                onClick={closeForm}

              >
                <FaChevronLeft  />
                <span>Back to Stores</span>
              </button>
              {editingId ? (
                <>
                <button
                  type="button"
                  className="admin-reference-store-delete"
                  onClick={() => editingStore && handleDelete(editingStore)}
                  disabled={saving || !editingStore}
                >
                  <FaTrash aria-hidden="true" />
                  <span>Delete Store</span>
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || Boolean(uploadingField)}

                >
                  {saving ? (
                    <FaSpinner  />
                  ) : (
                    <FaSave  />
                  )}
                  <span>Save Changes</span>
                </button>
                </>
              ) : null}
            </div>
          </div>
        </div>

        <section >
          <div >
            <h2 >
              Store Preview
            </h2>
          </div>
          <div >
            {bannerPreviewUrl ? (
              <div >
                <img
                  src={bannerPreviewUrl}
                  alt="Store banner preview"

                />
              </div>
            ) : null}
            <div >
              <div >
                {logoPreviewUrl ? (
                  <img
                    src={logoPreviewUrl}
                    alt={formData.name || "Store preview"}

                  />
                ) : (
                  <FaStore  />
                )}
              </div>
              <div >
                <p >
                  {formData.name.trim() || "Store Name"}
                </p>
                <p >
                  {previewWebsiteLabel}
                </p>
                <div >
                  {formData.type ? (
                    <span >
                      {formData.type}
                    </span>
                  ) : null}
                  <EditorStatusChip
                    label={formData.status === "active" ? "Active" : "Inactive"}
                    tone={previewStatusTone}

                  />
                </div>
              </div>
            </div>
            <div >
              <p>URL: {previewStoreUrl}</p>
              <p >{previewDescription}</p>
            </div>
          </div>
        </section>

        <div >
          <div >
            <section >
              <div >
                <h2 >
                  Basic Information
                </h2>
              </div>
              <div >
                <div >
                  <div>
                    <label >
                      Store Name <span >*</span>
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleInputChange}
                      placeholder="Enter store name"

                    />
                  </div>

                  <div>
                    <label >
                      Store Slug <span >*</span>
                    </label>
                    <div >
                      <span >
                        hooks.in/stores/
                      </span>
                      <input
                        type="text"
                        name="slug"
                        value={formData.slug}
                        onChange={handleInputChange}
                        placeholder="enter-store-slug"

                      />
                    </div>
                    <p >
                      URL: {previewStoreUrl}
                    </p>
                  </div>

                  <div>
                    <label >
                      Store Logo <span >*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => triggerAssetInput("logo")}

                    >
                      {logoPreviewUrl ? (
                        <div >
                          <img
                            src={logoPreviewUrl}
                            alt="Store logo preview"

                          />
                          <span >
                            Change
                          </span>
                        </div>
                      ) : isUploadingLogo ? (
                        <>
                          <FaSpinner  />
                          <span >
                            Uploading logo...
                          </span>
                        </>
                      ) : (
                        <>
                          <FaUpload  />
                          <span >
                            Upload logo
                          </span>
                          <span >
                            PNG, JPG or SVG up to 2MB
                          </span>
                        </>
                      )}
                    </button>
                    {logoPreviewUrl ? (
                      <button
                        type="button"
                        onClick={() => clearAsset("logo")}

                      >
                        Remove logo
                      </button>
                    ) : null}
                  </div>
                </div>

                <div >
                  <div>
                    <label >
                      Store Type <span >*</span>
                    </label>
                    <select
                      name="type"
                      value={formData.type}
                      onChange={handleInputChange}

                    >
                      <option value="">Select store type</option>
                      {availableStoreTypes.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label >
                      Website URL <span >*</span>
                    </label>
                    <input
                      type="url"
                      name="website"
                      value={formData.website}
                      onChange={handleInputChange}
                      placeholder="https://www.example.com"

                    />
                  </div>

                  <div>
                    <div >
                      <label >
                        Short Description
                      </label>
                      <span >
                        {formData.short_description.length} / 200
                      </span>
                    </div>
                    <textarea
                      name="short_description"
                      value={formData.short_description}
                      onChange={handleInputChange}
                      rows={2}
                      placeholder="Enter short description about the store..."

                    />
                  </div>
                </div>

                <div >
                  <div>
                    <label >
                      Store Banner
                    </label>
                    <button
                      type="button"
                      onClick={() => triggerAssetInput("banner")}

                    >
                      {bannerPreviewUrl ? (
                        <div >
                          <img
                            src={bannerPreviewUrl}
                            alt="Store banner preview"

                          />
                          <span >
                            Change
                          </span>
                        </div>
                      ) : isUploadingBanner ? (
                        <>
                          <FaSpinner  />
                          <span >
                            Uploading banner...
                          </span>
                        </>
                      ) : (
                        <>
                          <FaUpload  />
                          <span >
                            Upload banner
                          </span>
                          <span >
                            PNG, JPG or SVG up to 5MB
                          </span>
                        </>
                      )}
                    </button>
                    {bannerPreviewUrl ? (
                      <button
                        type="button"
                        onClick={() => clearAsset("banner")}

                      >
                        Remove banner
                      </button>
                    ) : null}
                  </div>

                  <div>
                    <label >
                      Store Established Year
                    </label>
                    <select
                      name="established_year"
                      value={formData.established_year}
                      onChange={handleInputChange}

                    >
                      <option value="">Select year</option>
                      {yearOptions.map((year) => (
                        <option key={year} value={year}>
                          {year}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </section>

            <section >
              <div >
                <h2 >
                  Owner Information
                </h2>
              </div>
              <div >
                <div>
                  <label >
                    Owner Name
                  </label>
                  <input
                    type="text"
                    name="owner_name"
                    value={formData.owner_name}
                    onChange={handleInputChange}
                    placeholder="Enter owner / company name"

                  />
                </div>

                <div>
                  <label >
                    Owner Email
                  </label>
                  <input
                    type="email"
                    name="owner_email"
                    value={formData.owner_email}
                    onChange={handleInputChange}
                    placeholder="Enter email address"

                  />
                </div>

                <div>
                  <label >
                    Owner Phone
                  </label>
                  <div >
                    <input
                      type="text"
                      name="owner_phone_code"
                      value={formData.owner_phone_code}
                      onChange={handleInputChange}
                      placeholder="+1"

                    />
                    <input
                      type="text"
                      name="owner_phone"
                      value={formData.owner_phone}
                      onChange={handleInputChange}
                      placeholder="Enter phone number"

                    />
                  </div>
                </div>
              </div>
            </section>

            <section >
              <div >
                <h2 >
                  Store Address
                </h2>
              </div>
              <div >
                <div>
                  <label >
                    Country
                  </label>
                  <select
                    name="country"
                    value={formData.country}
                    onChange={handleInputChange}

                  >
                    <option value="">Select country</option>
                    {availableCountries.map((country) => (
                      <option key={country} value={country}>
                        {country}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label >
                    State / Province
                  </label>
                  <select
                    name="state"
                    value={formData.state}
                    onChange={handleInputChange}

                  >
                    <option value="">Select state / province</option>
                    {stateOptions.map((state) => (
                      <option key={state} value={state}>
                        {state}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label >
                    City
                  </label>
                  <input
                    type="text"
                    name="city"
                    value={formData.city}
                    onChange={handleInputChange}
                    placeholder="Enter city"

                  />
                </div>

                <div>
                  <label >
                    Address
                  </label>
                  <input
                    type="text"
                    name="address"
                    value={formData.address}
                    onChange={handleInputChange}
                    placeholder="Enter full address"

                  />
                </div>

                <div>
                  <label >
                    Zip / Postal Code
                  </label>
                  <input
                    type="text"
                    name="postal_code"
                    value={formData.postal_code}
                    onChange={handleInputChange}
                    placeholder="Enter zip / postal code"

                  />
                </div>
              </div>
            </section>

            <section >
              <div >
                <h2 >
                  Additional Information
                </h2>
              </div>
              <div >
                <div >
                  <div>
                    <label >
                      Products Sold
                    </label>
                    <select
                      name="products_sold"
                      value={formData.products_sold}
                      onChange={handleInputChange}

                    >
                      {availableProductCategories.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label >
                      Payment Methods
                    </label>
                    <div >
                      {availablePaymentMethods.map((method) => {
                        const active = formData.payment_methods.includes(method);
                        return (
                          <button
                            key={method}
                            type="button"
                            onClick={() => togglePaymentMethod(method)}

                          >
                            {method}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label >
                      Shipping Available
                    </label>
                    <div >
                      {[true, false].map((value) => {
                        const active = formData.shipping_available === value;
                        return (
                          <button
                            key={String(value)}
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                shipping_available: value,
                              }))
                            }

                          >
                            {value ? "Yes" : "No"}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label >
                      Store Status
                    </label>
                    <select
                      name="status"
                      value={formData.status}
                      onChange={handleInputChange}

                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>
              </div>
            </section>

            <section >
              <div >
                <div >
                  {editingStore ? (
                    <button
                      type="button"
                      onClick={() => handleDelete(editingStore)}
                      disabled={saving}

                    >
                      <FaTrash  />
                      <span>Delete Store</span>
                    </button>
                  ) : (
                    <span  />
                  )}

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
                      disabled={saving || Boolean(uploadingField)}

                    >
                      {saving ? (
                        <FaSpinner  />
                      ) : editingId ? (
                        <FaSave  />
                      ) : (
                        <FaPlus  />
                      )}
                      <span>{editingId ? "Save Changes" : "Create Store"}</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <section >
              <div >
                <h2 >
                  {editingId ? "Store Status" : "Store Tips"}
                </h2>
              </div>
              <div >
                {editingId ? (
                  <>
                    <div >
                      <span>Status</span>
                      <EditorStatusChip
                        label={formData.status === "active" ? "Active" : "Inactive"}
                        tone={previewStatusTone}

                      />
                    </div>
                    <div >
                      <span>Verified</span>
                      <span >
                        {formData.verified ? "Yes" : "No"}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <p>Add an official logo and banner for better recognition.</p>
                    <p>Make sure the website URL is correct and accessible.</p>
                    <p>Choose the right store type to help users find it easily.</p>
                  </>
                )}
              </div>
            </section>
          </div>

          <aside >
            <section >
              <div >
                <h2 >
                  Store Preview
                </h2>
              </div>
              <div >
                {bannerPreviewUrl ? (
                  <div >
                    <img
                      src={bannerPreviewUrl}
                      alt="Store banner preview"

                    />
                  </div>
                ) : null}
                <div >
                  {logoPreviewUrl ? (
                    <img
                      src={logoPreviewUrl}
                      alt={formData.name || "Store preview"}

                    />
                  ) : (
                    <FaStore  />
                  )}
                </div>
                <div>
                  <h3 >
                    {formData.name.trim() || "Store Name"}
                  </h3>
                  <p >
                    {previewWebsiteLabel}
                  </p>
                </div>
                <div >
                  {formData.type ? (
                    <span >
                      {formData.type}
                    </span>
                  ) : null}
                  <EditorStatusChip
                    label={formData.status === "active" ? "Active" : "Inactive"}
                    tone={previewStatusTone}

                  />
                </div>
                <p >{previewDescription}</p>
                {previewWebsiteHref ? (
                  <a
                    href={previewWebsiteHref}
                    target="_blank"
                    rel="noreferrer"

                  >
                    Visit Store
                  </a>
                ) : null}
              </div>
            </section>

            {editingId ? (
              <>
                <section >
                  <div >
                    <h2 >
                      Store Status
                    </h2>
                  </div>
                  <div >
                    <div >
                      <span>Status</span>
                      <EditorStatusChip
                        label={formData.status === "active" ? "Active" : "Inactive"}
                        tone={previewStatusTone}

                      />
                    </div>
                    <div >
                      <span>Verified</span>
                      <span >
                        {formData.verified ? "Yes" : "No"}
                      </span>
                    </div>
                    <div >
                      <span>Products</span>
                      <span >
                        {editingStore?.productsCount?.toLocaleString() || "0"}
                      </span>
                    </div>
                    <div >
                      <span>Joined On</span>
                      <span >
                        {editingStore?.createdLabel || "Not set"}
                      </span>
                    </div>
                    <div >
                      <span>Last Updated</span>
                      <span >
                        {editingStore?.updatedDetailedLabel || "Not set"}
                      </span>
                    </div>
                  </div>
                </section>

                <section >
                  <div >
                    <div >
                      <h2 >
                        Recent Activity
                      </h2>
                      <span >
                        View All
                      </span>
                    </div>
                  </div>
                  <div >
                    {recentActivity.map((item) => (
                      <div key={`${item.title}-${item.detail}`} >
                        <span

                        />
                        <div>
                          <p >
                            {item.title}
                          </p>
                          <p >
                            {item.detail}
                          </p>
                          <p >
                            {item.helper}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            ) : (
              <>
                <section >
                  <div >
                    <h2 >
                      Store Tips
                    </h2>
                  </div>
                  <div >
                    <p>Add an official logo and banner for better recognition.</p>
                    <p>Make sure the website URL is correct and accessible.</p>
                    <p>Choose the right store type to help users find it easily.</p>
                    <p>You can update all details anytime after creation.</p>
                  </div>
                </section>

                <section >
                  <div >
                    <h2 >
                      Need Help?
                    </h2>
                  </div>
                  <div >
                    <p>Learn how to manage stores effectively.</p>
                    <button
                      type="button"

                    >
                      View Documentation
                    </button>
                  </div>
                </section>
              </>
            )}
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-reference-screen admin-reference-store">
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
              <p >{toast.title}</p>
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

      <div className="admin-reference-heading">
        <div className="admin-reference-heading-copy">
          <h1>Store management</h1>
          <p>Maintain retailer profiles, store links and offer-source integrations.</p>
        </div>
        <div className="admin-reference-heading-actions">
          <button
            type="button"
            onClick={handleAddNew}
            className="admin-action-button is-primary"
          >
            <FaPlus />
            <span>Add store</span>
          </button>
        </div>
      </div>

      <AdminWorkspaceTabs group="specifications" />

      <div className="admin-reference-summary">
        {statCards.map((card) => (
          <StatCard key={card.label} {...card} />
        ))}
      </div>

      {error ? (
        <div >
          <FaExclamationCircle  />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="admin-reference-content">
        <div>
          {showForm ? (
            <section>
              <div >
                <div >
                  <div>
                    <h2 >
                      {editingId ? "Edit Store" : "Add New Store"}
                    </h2>
                    <p >
                      Update the store name, logo, and live status used across
                      product mapping flows.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeForm}

                  >
                    <FaTimes  />
                    <span>Close</span>
                  </button>
                </div>
              </div>

              <div >
                <div >
                  <div >
                    <div>
                      <label >
                        Store Name
                      </label>
                      <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleInputChange}
                        placeholder="e.g. Amazon, Flipkart, Vijay Sales"

                      />
                    </div>

                    <div>
                      <label >
                        Status
                      </label>
                      <select
                        name="status"
                        value={formData.status}
                        onChange={handleInputChange}

                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label >
                      Store Logo
                    </label>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleImageUpload}
                      accept="image/jpeg,image/png,image/jpg,image/svg+xml,image/webp"

                    />

                    {imagePreview ? (
                      <button
                        type="button"
                        onClick={triggerFileInput}

                      >
                        <img
                          src={imagePreview}
                          alt="Store preview"

                        />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={triggerFileInput}

                      >
                        {uploadingImage ? (
                          <FaSpinner  />
                        ) : (
                          <FaImage  />
                        )}
                        <span >
                          Upload store logo
                        </span>
                        <span >
                          JPEG, PNG, SVG, WebP up to 5MB
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                <div >
                  <button
                    type="button"
                    onClick={closeForm}

                  >
                    <FaTimes  />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving || uploadingImage}

                  >
                    {saving || uploadingImage ? (
                      <FaSpinner  />
                    ) : (
                      <FaSave  />
                    )}
                    <span>{editingId ? "Update Store" : "Save Store"}</span>
                  </button>
                </div>
              </div>
            </section>
          ) : null}

          <div className="admin-reference-toolbar admin-reference-store-toolbar">
            <div className="admin-reference-search">
              <FaSearch />
              <input
                type="text"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search by name, model or SKU..."
              />
            </div>

            <div className="admin-reference-filters">
              <select
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value)}
                aria-label="Filter by store type"
              >
                <option value="all">Store type: All</option>
                {uniqueTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                aria-label="Filter by status"
              >
                <option value="all">Status: All</option>
                {STATUS_OPTIONS.filter((option) => option.value !== "all").map(
                  (option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ),
                )}
              </select>
            </div>

            <button
              type="button"
              className="admin-reference-export"
              onClick={exportStores}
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
                    <th>Store</th>
                    <th>Type</th>
                    <th>Product Links</th>
                    <th>Country</th>
                    <th>Last Verified</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan="7">
                        <FaSpinner  />
                      </td>
                    </tr>
                  ) : paginatedStores.length ? (
                    paginatedStores.map((store) => (
                      <tr key={store.id}>
                        <td className="hooks-table-store-name">
                          {store.displayName}
                        </td>
                        <td>{store.typeLabel}</td>
                        <td>
                          {store.productsCount.toLocaleString()}
                        </td>
                        <td>{store.countryLabel}</td>
                        <td>
                          {store.lastVerifiedLabel === "Not set"
                            ? "-"
                            : store.lastVerifiedLabel}
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`hooks-table-status ${
                              !store.verified
                                ? "hooks-table-status-verify"
                                : store.status === "active"
                                  ? "hooks-table-status-published"
                                  : "hooks-table-status-draft"
                            }`}
                            onClick={() =>
                              store.verified
                                ? toggleStatus(store)
                                : handleEdit(store)
                            }
                            disabled={saving}
                            aria-label={
                              !store.verified
                                ? `Review URL for ${store.displayName}`
                                : `Set ${store.displayName} ${
                                    store.status === "active" ? "inactive" : "active"
                                  }`
                            }
                          >
                            {!store.verified
                              ? "Verify URL"
                              : store.status === "active"
                                ? "Active"
                                : "Inactive"}
                          </button>
                        </td>
                        <td>
                          <div className="hooks-table-actions">
                            <button
                              type="button"
                              onClick={() => handleEdit(store)}
                              aria-label={`Edit ${store.displayName}`}
                              title="Edit store"
                            >
                              <FaEdit aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="7">
                        <div >
                          <div >
                            <FaStore  />
                          </div>
                          <p >
                            No stores found
                          </p>
                          <p >
                            Try adjusting your search or add a new store.
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </CommonTable>
            </div>

            <div className="admin-reference-mobile-cards">
              {loading ? (
                <div >
                  <FaSpinner  />
                </div>
              ) : paginatedStores.length ? (
                paginatedStores.map((store) => (
                  <article
                    key={`mobile-${store.id}`}

                  >
                    <div >
                      <div >
                        <div >
                          {store.logoUrl ? (
                            <img
                              src={store.logoUrl}
                              alt={store.displayName}

                            />
                          ) : (
                            <FaStore  />
                          )}
                        </div>
                        <div >
                          <h3 >
                            {store.displayName}
                          </h3>
                          <p >{store.slug}</p>
                        </div>
                      </div>
                    </div>

                    <div >
                      <div>
                        <p >Last Verified</p>
                        <p >
                          {store.lastVerifiedLabel === "Not set"
                            ? "-"
                            : store.lastVerifiedLabel}
                        </p>
                      </div>
                      <div>
                        <p >
                          Owner
                        </p>
                        <p >{store.ownerLabel}</p>
                      </div>
                      <div>
                        <p >
                          Country
                        </p>
                        <p >
                          {store.countryFlag ? `${store.countryFlag} ` : ""}
                          {store.countryLabel}
                        </p>
                      </div>
                      <div>
                        <p >
                          Type
                        </p>
                        <p >{store.typeLabel}</p>
                      </div>
                      <div>
                        <p >
                          Products
                        </p>
                        <p >
                          {store.productsCount.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p >
                          Joined On
                        </p>
                        <p >{store.createdLabel}</p>
                      </div>
                      <div>
                        <p >
                          Status
                        </p>
                        <div >
                          <button
                            type="button"
                            onClick={() =>
                              store.verified
                                ? toggleStatus(store)
                                : handleEdit(store)
                            }

                          >
                            <EditorStatusChip
                              label={
                                !store.verified
                                  ? "Verify URL"
                                  : store.status === "active"
                                    ? "Active"
                                    : "Inactive"
                              }
                              tone={
                                !store.verified
                                  ? "warning"
                                  : store.status === "active"
                                    ? "success"
                                    : "danger"
                              }

                            />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div >
                      <button
                        type="button"
                        onClick={() => handleEdit(store)}

                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(store)}

                      >
                        Delete
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <div >
                  <div >
                    <FaStore  />
                  </div>
                  <p >
                    No stores found
                  </p>
                  <p >
                    Try adjusting your search or add a new store.
                  </p>
                </div>
              )}
            </div>

            <div className="admin-reference-pagination">
              <div >
                <p >
                  Showing {filteredStores.length ? startIndex + 1 : 0}-
                  {Math.min(startIndex + itemsPerPage, filteredStores.length)} of{" "}
                  {filteredStores.length.toLocaleString()} records
                </p>

                <div >
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((prev) => Math.max(prev - 1, 1))
                    }
                    disabled={currentPageSafe === 1}

                  >
                    <FaChevronLeft />
                  </button>

                  {visiblePageNumbers.map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      className={page === currentPageSafe ? "is-active" : ""}
                    >
                      {page}
                    </button>
                  ))}
                  {visiblePageNumbers[visiblePageNumbers.length - 1] <
                  totalPages ? (
                    <span aria-hidden="true">...</span>
                  ) : null}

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

        <aside >
          <section >
            <div >
              <h2 >
                Stores Overview
              </h2>
            </div>
            <div >
              <StoresOverviewRing
                active={activeStores}
                inactive={inactiveStores}
                unverified={unverifiedStores}
              />
            </div>
          </section>

          <section >
            <div >
              <div >
                <h2 >
                  Top Stores by Products
                </h2>
                <button
                  type="button"
                  onClick={() => setCurrentPage(1)}

                >
                  View All
                </button>
              </div>
            </div>
            <div >
              {topStores.length ? (
                topStores.map((store, index) => (
                  <div
                    key={`top-store-${store.id}`}

                  >
                    <span >
                      {index + 1}.
                    </span>
                    <div >
                      <div >
                        <span >
                          {store.displayName}
                        </span>
                      </div>
                      <div >
                        <div


                        />
                      </div>
                    </div>
                    <span >
                      {store.productsCount.toLocaleString()}
                    </span>
                  </div>
                ))
              ) : (
                <p >
                  No store usage data is available yet.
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
                onClick={handleAddNew}

              >
                <FaPlus  />
                <span>Add New Store</span>
              </button>
              <button
                type="button"
                onClick={() => fetchStores(false)}

              >
                <FaUpload  />
                <span>Import Stores</span>
              </button>
              <button
                type="button"
                onClick={clearFilters}

              >
                <FaFilter  />
                <span>Reset Filters</span>
              </button>
            </div>
          </section>

          <section >
            <div >
              <h2 >Need Help?</h2>
            </div>
            <div >
              <p>
                Store records here are used in product variant mapping screens
                for mobiles, laptops, and appliances.
              </p>
              <p>
                Verified state is inferred from the existing verification fields
                when available, otherwise active stores are treated as verified
                for this overview.
              </p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};

export default OnlineStoreManagement;
